import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { PlannerState } from "../types";
import type { SharedSession, SyncStatus } from "../types/sync";
import { applySharedState } from "../lib/sharedState";
import {
  fetchSharedPlanner,
  flushOutbox,
  queueSharedState,
  subscribeToPlanner,
} from "../lib/sync";
import { readSyncMeta, setSharedSession } from "../lib/syncStorage";
export function useSharedPlanner(
  state: PlannerState,
  setState: Dispatch<SetStateAction<PlannerState>>,
) {
  const [session, setSession] = useState<SharedSession | undefined>(
      () => readSyncMeta().session,
    ),
    [status, setStatus] = useState<SyncStatus>(() =>
      session ? (navigator.onLine ? "connecting" : "offline") : "private",
    );
  const applying = useRef(false),
    first = useRef(true);
  const refreshSession = useCallback(
    () => setSession(readSyncMeta().session),
    [],
  );
  const plannerId=session?.plannerId;
  useEffect(() => {
    const current=readSyncMeta().session;
    if (!current||!plannerId) return;
    let active = true;
    void fetchSharedPlanner(plannerId)
      .then((remote) => {
        if (!active) return;
        applying.current = true;
        setState((local) => applySharedState(remote.state, local));
        const next = {
          ...current,
          revision: remote.revision,
          lastSyncedAt: remote.updatedAt,
        };
        setSharedSession(next);
        setSession(next);
        setStatus("saved");
      })
      .catch(() => setStatus(navigator.onLine ? "error" : "offline"));
    const unsubscribe = subscribeToPlanner(
      current,
      (remote, revision) => {
        applying.current = true;
        setState((local) => applySharedState(remote, local));
        const next = {
          ...readSyncMeta().session!,
          revision,
          lastSyncedAt: new Date().toISOString(),
        };
        setSharedSession(next);
        setSession(next);
        setStatus("saved");
      },
      setStatus,
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [plannerId, setState]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!session || applying.current) {
      applying.current = false;
      return;
    }
    setStatus(navigator.onLine ? "pending" : "offline");
    const timer = setTimeout(async () => {
      await queueSharedState(state);
      await flushOutbox(setStatus);
      refreshSession();
    }, 700);
    return () => clearTimeout(timer);
  }, [state, session, refreshSession]);
  useEffect(() => {
    const online = () => {
        setStatus("connecting");
        void flushOutbox(setStatus).then(refreshSession);
      },
      offline = () => setStatus("offline");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [refreshSession]);
  return { session, status, refreshSession };
}
