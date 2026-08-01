# Stillday Daily Planner

Stillday is a calm, local-first daily planner PWA with a schedule, Brain Dump, deterministic Auto-Plan, repeating tasks, routines, Eisenhower Matrix, Focus Mode, backups, and offline support.

## Features and task behaviour

- One-off tasks belong to one local calendar date and may be scheduled or loose.
- Repeating definitions resolve on demand for daily, weekday, weekly, selected-weekday, and monthly patterns.
- Daily routines repeat daily. Completion and skip exceptions are recorded per date.
- Brain Dump tasks may be global or date-assigned, searched, edited, completed, scheduled, reordered, or sent through Auto-Plan.
- Auto-Plan preserves fixed blocks, avoids the past and overlaps, and reports items that do not fit.
- Focus Mode has a refresh-safe countdown and optional completion notifications.

## Moving and resizing tasks

On pointer devices, drag a Brain Dump item onto an hourly schedule row, drag a scheduled one-off block to another hour, or drag Brain Dump items over one another to reorder them. Drop rows highlight while active. A conflict names the overlapping task and requires confirmation; locked tasks cannot be moved.

Every drag action has a non-drag alternative: open the task editor to choose its date, start time, and duration. Scheduled blocks expose labelled **−** and **+** buttons that change duration in 15-minute steps. These controls are keyboard accessible, enforce a 15-minute minimum and eight-hour maximum, respect the configured day end, and refuse conflicting changes.

## Recurring editing scopes

Editing a repeating occurrence offers three scopes:

- **This occurrence only** stores a dated exception without changing the series.
- **This and future occurrences** ends the original definition the day before the selected date and creates a new definition beginning on that date. Historical completion, skip, and exception records remain intact.
- **Entire series** updates the definition while retaining its dated history.

Deletion provides the same scopes: skip one occurrence, end future occurrences, or remove the complete definition. Recurrences are generated on demand and duplicate occurrence IDs are suppressed.

## Focus notifications

Enable notifications explicitly under **Settings → Focus notifications**. Permission is requested only after pressing Enable. Focus timers continue normally when permission is denied or notifications are unsupported.

## Stack and commands

React 19, strict TypeScript, Vite, Tailwind CSS 4, Zod, Lucide, vite-plugin-pwa, Vitest, and React Testing Library.

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

## Data and privacy

Data is versioned and stored only in this browser's `localStorage`; there is no account, analytics, server, or external task-data transfer. Export regularly from **Settings → Export backup**. Imported JSON is schema-validated and rendered only as text.

## Project structure

- `src/types` — domain models
- `src/components/schedule` — schedule and Brain Dump presentation
- `src/lib/recurrence.ts` — occurrence resolution and series operations
- `src/lib/tasks.ts` — movement, ordering, conflicts, resizing, and carry-forward
- `src/lib/optimizer.ts` — deterministic planning
- `src/lib/storage.ts` — migrations, persistence, imports, and timer restoration
- `src/lib/notifications.ts` — permission and notification boundary
- `src/tests` — behavioural verification

## Test coverage

Tests cover recurrence matching and completion isolation, all recurring edit/delete scopes, future splitting across every supported frequency, historical exception preservation, carry-forward deduplication, movement and ordering, overlap detection, duration bounds, Auto-Plan behavior, local-date separation, persistence, corrupt-data recovery, schema migration, import rejection, theme persistence, and active timer restoration.

## Known limitations

- Native browser drag behavior is strongest with mouse and trackpad; touch-browser support varies. The editor and labelled controls are the supported touch and keyboard alternatives.
- Schedule drops snap to hourly rows; the editor supports precise times.
- Device-local storage does not sync across browsers.

## Future AI integration

The scheduling engine is separated from the UI so a future provider can implement the same planning contract. No API key or remote AI integration is shipped.

## Shared planners

Stillday can optionally keep one planner synchronized between two people through Supabase. The owner opens **Settings → Share this planner**, enters a name, and creates a 12-character link code. The code expires after 10 minutes and can be redeemed once. A partner chooses **Join a planner**, enters the code and a display name, and receives the shared planner. Existing local data is saved as a private pre-join backup before remote data is applied.

Anonymous Supabase Auth sessions persist securely through normal refreshes and PWA restarts. Membership is checked by PostgreSQL functions and row-level security on every read or write. Planner IDs supplied by clients never grant access by themselves.

### Data boundaries

Tasks, Brain Dump items, schedule placements, recurring definitions, routines, completion/skip exceptions, carry-forward history, day bounds, default duration, and break preferences are shared. Theme, notification permission, onboarding state, and the last viewed date remain specific to each device.

The validated shared snapshot is authoritative while the local planner remains an immediate cache. Offline edits are coalesced into a persistent outbox, retried on reconnection, and acknowledged by unique operation IDs. Supabase Realtime delivers snapshot updates to the other client. Revisions reject stale writes rather than silently overwriting a newer snapshot.

### Backend setup

1. Create a Supabase project and enable Anonymous Sign-Ins under Authentication.
2. Apply the migrations in order:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

3. Copy `.env.example` to `.env.local` and set the project URL and public anon key. Never put a service-role key in the frontend.
4. Start Stillday with `npm run dev`.

The migrations create Stillday-prefixed planner, membership, invite, snapshot, operation, and attempt tables. They also install RLS policies, membership-checked RPCs, invite expiry, single-use redemption, creation/attempt limits, idempotent operations, and the Realtime publication. They do not reuse or collide with Milk's `families` or `sessions` tables.

### Offline and conflict behavior

Offline changes stay in the browser and show a calm pending state. On reconnection, the client submits the latest local snapshot with its last known revision. Duplicate submissions return the original resulting revision. If another device has already changed the planner, the stale submission is rejected and retained locally so the user can reload the latest shared state without silent loss.

### Leaving and stopping sharing

Members can leave after confirmation; owners can stop sharing. Both flows retain the current local planner. Export a backup first when a separate permanent copy is important. Stopping sharing deletes the remote shared space and revokes partner access; it does not clear the owner's local planner.

### Multi-client verification

After configuring a development Supabase project, open regular and private browser windows. Share from client A, redeem from client B, then create and complete tasks from both sides. Toggle client B offline in developer tools, make edits, reconnect, and confirm both clients converge. Reload both windows to confirm session restoration. Try the redeemed code in a third context to verify rejection.

### Milk architecture decision

Milk supplied the useful Supabase Realtime, optimistic local cache, persistent device identity, and offline-queue patterns. Its raw reusable family-code model was not copied: it derives a public family ID from a user-entered code and has no authenticated membership, expiry, single-use redemption, or RLS authorization. Stillday replaces that portion with anonymous Auth sessions, hashed server-generated invites, explicit membership, RLS, revisions, and idempotent RPC writes.
