import type { PlannerState } from "../types";
import type { SharedSession, SyncStatus } from "../types/sync";
import { applySharedState, toSharedState } from "./sharedState";
import {
  acknowledgeOperation,
  enqueueOperation,
  markSyncError,
  readSyncMeta,
  savePreJoinBackup,
  setSharedSession,
  validateRemoteState,
} from "./syncStorage";
import {
  ensureAnonymousSession,
  sharingConfigured,
  supabase,
} from "./supabase";
type StatusListener = (status: SyncStatus) => void;
const operationId = () => crypto.randomUUID();
export async function createSharedPlanner(
  state: PlannerState,
  displayName: string,
) {
  await ensureAnonymousSession();
  const result = await supabase!.rpc("stillday_create_planner", {
    initial_state: toSharedState(state),
    display_name: displayName || "Me",
  });
  if (result.error) throw result.error;
  const session = result.data as SharedSession;
  setSharedSession(session);
  return session;
}
export async function createInvite() {
  const session = readSyncMeta().session;
  if (!session) throw new Error("This planner is not shared.");
  const result = await supabase!.rpc("stillday_create_invite", {
    target_planner_id: session.plannerId,
  });
  if (result.error) throw result.error;
  return result.data as { code: string; expiresAt: string };
}
export async function joinSharedPlanner(
  code: string,
  displayName: string,
  current: PlannerState,
) {
  await ensureAnonymousSession();
  savePreJoinBackup(current);
  const result = await supabase!.rpc("stillday_redeem_invite", {
    invite_code: code.trim().toUpperCase(),
    display_name: displayName || "Partner",
  });
  if (result.error) throw result.error;
  const session = result.data as SharedSession;
  setSharedSession(session);
  const remote = await fetchSharedPlanner(session.plannerId);
  return { session, state: applySharedState(remote.state, current) };
}
export async function fetchSharedPlanner(plannerId: string) {
  const result = await supabase!
    .from("stillday_planner_snapshots")
    .select("state,revision,updated_at")
    .eq("planner_id", plannerId)
    .single();
  if (result.error) throw result.error;
  return {
    state: validateRemoteState(result.data.state),
    revision: result.data.revision as number,
    updatedAt: result.data.updated_at as string,
  };
}
export async function queueSharedState(state: PlannerState) {
  const session = readSyncMeta().session;
  if (!session) return;
  enqueueOperation({
    id: operationId(),
    plannerId: session.plannerId,
    baseRevision: session.revision,
    state: toSharedState(state),
    createdAt: new Date().toISOString(),
    attempts: 0,
  });
}
export async function flushOutbox(onStatus: StatusListener) {
  if (!sharingConfigured || !navigator.onLine) return onStatus("offline");
  const meta = readSyncMeta();
  if (!meta.session || !meta.outbox.length)
    return onStatus(meta.session ? "saved" : "private");
  onStatus("syncing");
  for (const operation of meta.outbox) {
    const result = await supabase!.rpc("stillday_apply_snapshot", {
      operation_id: operation.id,
      target_planner_id: operation.plannerId,
      base_revision: operation.baseRevision,
      next_state: operation.state,
    });
    if (result.error) {
      markSyncError(result.error.message);
      onStatus("error");
      return;
    }
    const session = {
      ...meta.session,
      revision: Number(result.data.revision),
      lastSyncedAt: new Date().toISOString(),
    };
    acknowledgeOperation(operation.id, session);
  }
  onStatus("saved");
}
export function subscribeToPlanner(
  session: SharedSession,
  onRemote: (state: PlannerState, revision: number) => void,
  onStatus: StatusListener,
) {
  const client = supabase;
  if (!client) return () => {};
  const channel = client
    .channel(`stillday:${session.plannerId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "stillday_planner_snapshots",
        filter: `planner_id=eq.${session.plannerId}`,
      },
      (payload) => {
        const row = payload.new as { state: unknown; revision: number };
        if (row.revision > readSyncMeta().session!.revision) {
          try {
            onRemote(validateRemoteState(row.state), row.revision);
          } catch {
            onStatus("error");
          }
        }
      },
    )
    .subscribe((status) =>
      onStatus(status === "SUBSCRIBED" ? "saved" : "connecting"),
    );
  return () => {
    void client.removeChannel(channel);
  };
}
export async function leaveSharedPlanner() {
  const session = readSyncMeta().session;
  if (!session) return;
  const result = await supabase!.rpc("stillday_leave_planner", {
    target_planner_id: session.plannerId,
  });
  if (result.error) throw result.error;
}
export async function stopSharing() {
  const session = readSyncMeta().session;
  if (!session) return;
  const result = await supabase!.rpc("stillday_stop_sharing", {
    target_planner_id: session.plannerId,
  });
  if (result.error) throw result.error;
}
