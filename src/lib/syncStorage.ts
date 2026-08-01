import { z } from "zod";
import type { PlannerState } from "../types";
import type { SharedSession, SyncMeta, SyncOperation } from "../types/sync";
const KEY = "stillday-shared-sync-v1";
const empty: SyncMeta = { outbox: [] };
export function readSyncMeta(): SyncMeta {
  try {
    const value = JSON.parse(
      localStorage.getItem(KEY) ?? "null",
    ) as SyncMeta | null;
    return value && Array.isArray(value.outbox)
      ? value
      : structuredClone(empty);
  } catch {
    return structuredClone(empty);
  }
}
export function writeSyncMeta(meta: SyncMeta) {
  try {
    localStorage.setItem(KEY, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}
export function setSharedSession(session: SharedSession) {
  const meta = readSyncMeta();
  writeSyncMeta({ ...meta, session, lastError: undefined });
}
export function clearSharedSession() {
  const meta = readSyncMeta();
  writeSyncMeta({ outbox: [], preJoinBackup: meta.preJoinBackup });
}
export function savePreJoinBackup(state: PlannerState) {
  const meta = readSyncMeta();
  writeSyncMeta({ ...meta, preJoinBackup: state });
}
export function enqueueOperation(operation: SyncOperation) {
  const meta = readSyncMeta();
  if (meta.outbox.some((item) => item.id === operation.id)) return;
  writeSyncMeta({ ...meta, outbox: [operation] });
}
export function acknowledgeOperation(id: string, session: SharedSession) {
  const meta = readSyncMeta();
  writeSyncMeta({
    ...meta,
    session,
    outbox: meta.outbox.filter((item) => item.id !== id),
    lastError: undefined,
  });
}
export function markSyncError(message: string) {
  const meta = readSyncMeta();
  writeSyncMeta({ ...meta, lastError: message });
}
export function validateRemoteState(value: unknown): PlannerState {
  const base = z.object({
    version: z.literal(3),
    tasks: z.array(z.unknown()),
    recurring: z.array(z.unknown()),
    exceptions: z.array(z.unknown()),
    settings: z.object({
      theme: z.string(),
      timeFormat: z.string(),
      dayStart: z.number(),
      dayEnd: z.number(),
      defaultMinutes: z.number(),
      breakMinutes: z.number(),
      onboarding: z.boolean(),
      lastDate: z.string(),
      notificationsEnabled: z.boolean(),
      notificationPrompted: z.boolean(),
    }),
  });
  const result = base.safeParse(value);
  if (!result.success)
    throw new Error("The shared planner returned invalid data.");
  return result.data as PlannerState;
}
