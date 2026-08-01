import { useState, type Dispatch, type SetStateAction } from "react";
import { Copy, Link2, LogOut, Users } from "lucide-react";
import type { PlannerState } from "../../types";
import type { SharedSession, SyncStatus } from "../../types/sync";
import {
  createInvite,
  createSharedPlanner,
  joinSharedPlanner,
  leaveSharedPlanner,
  stopSharing,
} from "../../lib/sync";
import { clearSharedSession } from "../../lib/syncStorage";
import { sharingConfigured } from "../../lib/supabase";
export function SharingPanel({
  state,
  setState,
  session,
  status,
  onSessionChanged,
  flash,
}: {
  state: PlannerState;
  setState: Dispatch<SetStateAction<PlannerState>>;
  session?: SharedSession;
  status: SyncStatus;
  onSessionChanged: () => void;
  flash: (message: string) => void;
}) {
  const [mode, setMode] = useState<"home" | "share" | "join">("home"),
    [code, setCode] = useState(""),
    [name, setName] = useState(""),
    [invite, setInvite] = useState<{ code: string; expiresAt: string }>(),
    [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      flash(
        error instanceof Error ? error.message : "Could not connect right now.",
      );
    } finally {
      setBusy(false);
    }
  };
  if (!sharingConfigured)
    return (
      <section>
        <h2>Share this planner</h2>
        <p className="muted">
          Add the Supabase settings described in the README to enable private
          sharing.
        </p>
      </section>
    );
  if (session)
    return (
      <section>
        <h2>
          <Users /> Shared planner
        </h2>
        <p className="muted">
          {status === "saved"
            ? "Changes saved"
            : status === "offline"
              ? "You are offline. Changes will sync when you reconnect."
              : status === "error"
                ? "Could not sync. Your changes are safe here."
                : "Saving changes…"}
        </p>
        <div className="data-actions">
          {session.role === "owner" && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const value = await createInvite();
                  setInvite(value);
                  flash("Link code ready");
                })
              }
            >
              <Link2 />
              Link your partner
            </button>
          )}
          {invite && (
            <>
              <strong className="share-code">{invite.code}</strong>
              <button
                className="secondary"
                onClick={() => void navigator.clipboard.writeText(invite.code)}
              >
                <Copy />
                Copy code
              </button>
              <span className="muted">Valid for 10 minutes</span>
            </>
          )}{" "}
          {session.role === "owner" && (
            <button className="danger" onClick={()=>{if(confirm("Stop sharing? Your planner will stay on this device, but your partner will lose access."))void run(async()=>{await stopSharing();clearSharedSession();onSessionChanged();flash("This planner is private again")})}}>Stop sharing</button>
          )}
          {session.role === "member" && (
            <button
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    "Leave this shared planner? Export a backup first if you want your own copy.",
                  )
                )
                  void run(async () => {
                    await leaveSharedPlanner();
                    clearSharedSession();
                    onSessionChanged();
                    flash("You left the shared planner");
                  });
              }}
            >
              <LogOut />
              Leave shared planner
            </button>
          )}
        </div>
      </section>
    );
  return (
    <section>
      <h2>Share this planner</h2>
      <p className="muted">Keep one planner in sync with someone you trust.</p>
      {mode === "home" && (
        <div className="data-actions">
          <button className="primary" onClick={() => setMode("share")}>
            Share this planner
          </button>
          <button className="secondary" onClick={() => setMode("join")}>
            Join a planner
          </button>
        </div>
      )}
      {mode === "share" && (
        <div className="share-form">
          <label>
            Your name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </label>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await createSharedPlanner(state, name);
                onSessionChanged();
                const value = await createInvite();
                setInvite(value);
                flash("Your planner is ready to share");
              })
            }
          >
            Create link code
          </button>
          {invite && <strong className="share-code">{invite.code}</strong>}
          <button className="text-btn" onClick={() => setMode("home")}>
            Cancel
          </button>
        </div>
      )}
      {mode === "join" && (
        <div className="share-form">
          <p className="muted">
            Your current planner will be kept as a local backup before joining.
          </p>
          <label>
            Link code
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={12}
            />
          </label>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button
            className="primary"
            disabled={busy || code.length < 6}
            onClick={() =>
              void run(async () => {
                const joined = await joinSharedPlanner(code, name, state);
                setState(joined.state);
                onSessionChanged();
                flash("You are both connected");
              })
            }
          >
            Join shared planner
          </button>
          <button className="text-btn" onClick={() => setMode("home")}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
