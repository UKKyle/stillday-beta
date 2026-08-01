# Stillday Daily Planner

Stillday is a calm, local-first daily planner PWA. Its schedule is central, with a Brain Dump, deterministic Auto-Plan, repeating tasks, routines, Eisenhower Matrix, Focus Mode, backups, and offline support.

## Features and task behaviour

- One-off tasks belong to one local calendar date and may be scheduled or loose.
- Repeating definitions resolve on demand for daily, weekday, weekly, selected-weekday, and monthly patterns; they are never expanded indefinitely.
- Daily routines repeat daily. Completion and skip exceptions are recorded per date, so completing today never completes tomorrow.
- Brain Dump tasks may be global or date-assigned, searched, edited, completed, scheduled, or sent through Auto-Plan.
- Auto-Plan ranks urgency, importance, priority, preferred time, and duration; preserves existing blocks; avoids the past and reports items that do not fit. Placements are previewed with reasons before application.
- Focus Mode runs a persistent local countdown. Settings cover theme, time format, day bounds, durations, and JSON backup/restore.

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

Install the app from the browser install control after the first production load. The app shell is cached and core planning works offline. Development mode does not fully emulate service-worker behavior.

## Data, privacy, and backup

Data is versioned and stored only in this browser's `localStorage`; there is no account, analytics, server, or external task-data transfer. Clearing browser storage can remove it. Export regularly from **Settings → Export backup**. Imported JSON is schema-validated and rendered only as text.

## Project structure

- `src/types` — domain model and Eisenhower derivation
- `src/lib/dates.ts` — local calendar-safe utilities
- `src/lib/recurrence.ts` — on-demand recurrence and exceptions
- `src/lib/optimizer.ts` — deterministic gap-based planning
- `src/lib/storage.ts` — versioned persistence and import validation
- `src/App.tsx` — composed views and interaction layer
- `src/tests` — recurrence, scheduling, and utility tests

## Algorithms

Recurring items use definitions plus dated exceptions, avoiding unbounded storage. Auto-Plan uses a deterministic 15-minute gap search. Existing scheduled blocks stay fixed; locked blocks are never overwritten. Suggestions are individually selectable and opt-in.

## Known limitations

- Drag-and-drop and pointer resizing are not included; editing time and duration is the accessible move/resize path.
- “This and future” series splitting is not exposed as a dedicated editor action.
- Browser notifications are not enabled; Focus Mode works without them.
- Device-local storage does not sync across browsers.

## Future AI integration

The scheduling engine is separated from the UI so a future provider can implement the same planning contract. No API key or remote AI integration is shipped.
