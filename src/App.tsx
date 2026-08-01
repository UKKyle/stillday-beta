import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Brain,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Clock3,
  Download,
  Focus,
  ListTodo,
  Lock,
  Menu,
  Moon,
  MoreHorizontal,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Upload,
  X,
} from "lucide-react";
import {
  addDays,
  formatHeading,
  formatTime,
  isToday,
  localDate,
  minutesToTime,
  timeToMinutes,
} from "./lib/dates";
import { autoPlan } from "./lib/optimizer";
import { resolveOccurrences } from "./lib/recurrence";
import {
  defaultState,
  loadState,
  saveState,
  validateImport,
} from "./lib/storage";
import {
  deriveEisenhower,
  type DisplayTask,
  type PlannerState,
  type PlanSuggestion,
  type RecurringTask,
  type Task,
} from "./types";

type View = "day" | "matrix" | "recurring" | "completed" | "settings";
type TaskDraft = { type?: Task["type"] | RecurringTask["type"]; title?: string; notes?: string; date?: string; startTime?: string; estimatedMinutes?: number; priority?: Task["priority"]; urgent?: boolean; important?: boolean; preferredTime?: Task["preferredTime"]; locked?: boolean; recurrence?: RecurringTask["recurrence"] };
const uid = () => crypto.randomUUID();
const label: { [K in DisplayTask["origin"]]: string } = {
  "one-off": "One-off",
  "brain-dump": "Brain dump",
  recurring: "Repeating",
  "daily-routine": "Routine",
  carried: "Carried",
};

export default function App() {
  const [state, setState] = useState<PlannerState>(loadState);
  const [date, setDate] = useState(state.settings.lastDate);
  const [view, setView] = useState<View>("day"),
    [brainOpen, setBrainOpen] = useState(true),
    [dialog, setDialog] = useState<"task" | "plan" | "focus" | null>(null);
  const [editing, setEditing] = useState<DisplayTask | null>(null),
    [toast, setToast] = useState(""),
    [query, setQuery] = useState(""),
    [plan, setPlan] = useState<{
      suggestions: PlanSuggestion[];
      unscheduled: DisplayTask[];
    } | null>(null);
  const [undo, setUndo] = useState<PlannerState | null>(null);
  useEffect(() => {
    saveState(state);
  }, [state]);
  useEffect(() => {
    setState((s) => ({ ...s, settings: { ...s.settings, lastDate: date } }));
  }, [date]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = state.settings.theme;
    const dark =
      state.settings.theme === "dark" ||
      (state.settings.theme === "system" &&
        matchMedia("(prefers-color-scheme: dark)").matches);
    root.classList.toggle("dark", dark);
  }, [state.settings.theme]);
  const tasks = useMemo<DisplayTask[]>(
    () => [
      ...state.tasks
        .filter((t) => t.date === date)
        .map(
          (t) =>
            ({
              ...t,
              sourceId: t.id,
              origin: t.carriedFromDate ? "carried" : t.type,
              date: t.date!,
            }) as DisplayTask,
        ),
      ...resolveOccurrences(state.recurring, state.exceptions, date),
    ],
    [state, date],
  );
  const brain = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !t.startTime &&
          (!t.date || t.date === date) &&
          (!query ||
            `${t.title} ${t.notes} ${t.category ?? ""}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [state.tasks, date, query],
  );
  const scheduled = tasks
    .filter((t) => t.startTime)
    .sort((a, b) => a.startTime!.localeCompare(b.startTime!));
  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 2600);
  };
  const commit = (fn: (s: PlannerState) => PlannerState, msg: string) => {
    setUndo(state);
    setState(fn);
    flash(msg);
  };
  function saveTask(data: TaskDraft) {
    const now = new Date().toISOString(),
      id = editing?.sourceId ?? uid(),
      type = data.type ?? "one-off";
    if (type === "recurring" || type === "daily-routine") {
      const r: RecurringTask = {
        id,
        type,
        title: data.title!,
        notes: data.notes ?? "",
        estimatedMinutes: data.estimatedMinutes ?? 30,
        priority: data.priority ?? "medium",
        urgent: !!data.urgent,
        important: !!data.important,
        preferredTime: data.preferredTime ?? "any",
        defaultStartTime: data.startTime,
        active: true,
        recurrence: data.recurrence ?? {
          frequency: type === "daily-routine" ? "daily" : "weekly",
          startDate: date,
        },
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (s) => ({
          ...s,
          recurring: [...s.recurring.filter((x) => x.id !== id), r],
        }),
        "Repeating task saved",
      );
    } else {
      const t: Task = {
        id,
        type,
        title: data.title!,
        notes: data.notes ?? "",
        date:
          type === "brain-dump" ? data.date || undefined : (data.date ?? date),
        startTime: data.startTime || undefined,
        estimatedMinutes:
          data.estimatedMinutes ?? state.settings.defaultMinutes,
        priority: data.priority ?? "medium",
        urgent: !!data.urgent,
        important: !!data.important,
        preferredTime: data.preferredTime ?? "any",
        completed: false,
        locked: !!data.locked,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (s) => ({ ...s, tasks: [...s.tasks.filter((x) => x.id !== id), t] }),
        "Task saved",
      );
    }
    setDialog(null);
    setEditing(null);
  }
  function toggle(t: DisplayTask) {
    if (t.origin === "recurring" || t.origin === "daily-routine")
      setState((s) => ({
        ...s,
        exceptions: [
          ...s.exceptions.filter(
            (e) => !(e.recurringTaskId === t.sourceId && e.date === date),
          ),
          {
            id: uid(),
            recurringTaskId: t.sourceId,
            date,
            completed: !t.completed,
            skipped: false,
            locked: t.locked,
          },
        ],
      }));
    else
      setState((s) => ({
        ...s,
        tasks: s.tasks.map((x) =>
          x.id === t.sourceId ? { ...x, completed: !x.completed } : x,
        ),
      }));
  }
  function remove(t: DisplayTask) {
    commit(
      (s) =>
        t.origin === "recurring" || t.origin === "daily-routine"
          ? {
              ...s,
              exceptions: [
                ...s.exceptions,
                {
                  id: uid(),
                  recurringTaskId: t.sourceId,
                  date,
                  completed: false,
                  skipped: true,
                  locked: false,
                },
              ],
            }
          : { ...s, tasks: s.tasks.filter((x) => x.id !== t.sourceId) },
      "Task removed — Undo available",
    );
  }
  function runPlan() {
    const result = autoPlan(
      tasks,
      state.settings.dayStart,
      state.settings.dayEnd,
      isToday(date)
        ? new Date().getHours() * 60 + new Date().getMinutes()
        : undefined,
    );
    setPlan(result);
    setDialog("plan");
  }
  function applyPlan() {
    if (!plan) return;
    setUndo(state);
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => {
        const p = plan.suggestions.find((x) => x.taskId === t.id && x.selected);
        return p
          ? {
              ...t,
              startTime: p.startTime,
              locked: p.locked,
              updatedAt: new Date().toISOString(),
            }
          : t;
      }),
    }));
    setDialog(null);
    flash("Plan applied");
  }
  const selectedFocus = scheduled.find((t) => !t.completed);
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Check size={16} />
          </span>
          <span>Stillday</span>
        </div>
        <nav className="view-tabs" aria-label="Main views">
          <button
            className={view === "day" ? "active" : ""}
            onClick={() => setView("day")}
          >
            <CalendarDays />
            Day
          </button>
          <button
            className={view === "matrix" ? "active" : ""}
            onClick={() => setView("matrix")}
          >
            <Brain />
            Matrix
          </button>
          <button
            className={view === "recurring" ? "active" : ""}
            onClick={() => setView("recurring")}
          >
            <RefreshCw />
            Repeating
          </button>
          <button
            className={view === "completed" ? "active" : ""}
            onClick={() => setView("completed")}
          >
            <Archive />
            Done
          </button>
        </nav>
        <div className="top-actions">
          <button
            className="icon-btn"
            aria-label="Toggle theme"
            onClick={() =>
              setState((s) => ({
                ...s,
                settings: {
                  ...s.settings,
                  theme: s.settings.theme === "dark" ? "light" : "dark",
                },
              }))
            }
          >
            {state.settings.theme === "dark" ? <Sun /> : <Moon />}
          </button>
          <button
            className="icon-btn"
            aria-label="Settings"
            onClick={() => setView("settings")}
          >
            <Settings />
          </button>
        </div>
      </header>
      {view === "day" && (
        <>
          <section className="datebar">
            <div className="date-nav">
              <button
                className="icon-btn"
                aria-label="Previous day"
                onClick={() => setDate(addDays(date, -1))}
              >
                <ChevronLeft />
              </button>
              <div>
                <h1>{formatHeading(date)}</h1>
                <span>{isToday(date) ? "Today" : "Planning ahead"}</span>
              </div>
              <button
                className="icon-btn"
                aria-label="Next day"
                onClick={() => setDate(addDays(date, 1))}
              >
                <ChevronRight />
              </button>
            </div>
            <div className="date-actions">
              <input
                aria-label="Choose date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              {!isToday(date) && (
                <button
                  className="secondary"
                  onClick={() => setDate(localDate())}
                >
                  Today
                </button>
              )}
              <button
                className="secondary focus-action"
                disabled={!selectedFocus}
                onClick={() => setDialog("focus")}
              >
                <Focus />
                Focus
              </button>
              <button className="primary" onClick={runPlan}>
                <Sparkles />
                Auto-Plan My Day
              </button>
            </div>
          </section>
          <main className={`workspace ${brainOpen ? "brain-visible" : ""}`}>
            <section className="schedule" aria-label="Daily schedule">
              <div className="schedule-head">
                <div>
                  <h2>Schedule</h2>
                  <p>
                    {scheduled.length} blocks ·{" "}
                    {tasks.filter((t) => t.completed).length} completed
                  </p>
                </div>
                <button
                  className="secondary"
                  onClick={() => {
                    setEditing(null);
                    setDialog("task");
                  }}
                >
                  <CirclePlus />
                  Add task
                </button>
              </div>
              <Timeline
                tasks={scheduled}
                settings={state.settings}
                date={date}
                onToggle={toggle}
                onEdit={(t) => {
                  setEditing(t);
                  setDialog("task");
                }}
                onDelete={remove}
              />
            </section>
            <aside className="brain-panel">
              <div className="brain-head">
                <div>
                  <h2>Brain Dump</h2>
                  <span>{brain.length}</span>
                </div>
                <button
                  className="icon-btn desktop-only"
                  aria-label="Close Brain Dump"
                  onClick={() => setBrainOpen(false)}
                >
                  <X />
                </button>
              </div>
              <div className="quick">
                <input
                  aria-label="Quick add task"
                  placeholder="Capture a task…"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.currentTarget.value.trim()) {
                      saveTask({
                        title: e.currentTarget.value.trim(),
                        type: "brain-dump",
                      });
                      e.currentTarget.value = "";
                    }
                  }}
                />
                <CirclePlus />
              </div>
              <label className="search">
                <Search />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tasks"
                />
              </label>
              <div className="brain-list">
                {brain.length ? (
                  brain.map((t) => (
                    <BrainItem
                      key={t.id}
                      task={{
                        ...t,
                        sourceId: t.id,
                        origin: t.carriedFromDate ? "carried" : t.type,
                        date: t.date ?? date,
                      }}
                      onToggle={toggle}
                      onSchedule={(t) => {
                        setEditing(t);
                        setDialog("task");
                      }}
                      onDelete={remove}
                    />
                  ))
                ) : (
                  <Empty
                    icon={<ListTodo />}
                    title="Your mind is clear"
                    body="Capture anything here, then schedule it when you're ready."
                  />
                )}
              </div>
            </aside>
          </main>
          <nav className="mobile-nav">
            <button onClick={() => setView("day")}>
              <CalendarDays />
              Day
            </button>
            <button onClick={() => setBrainOpen(!brainOpen)}>
              <Brain />
              Brain
            </button>
            <button className="mobile-add" onClick={() => setDialog("task")}>
              <CirclePlus />
            </button>
            <button onClick={() => setView("matrix")}>
              <Menu />
              Matrix
            </button>
            <button onClick={() => setView("settings")}>
              <Settings />
              Settings
            </button>
          </nav>
          {!brainOpen && (
            <button
              className="brain-toggle desktop-only"
              onClick={() => setBrainOpen(true)}
            >
              <Brain />
              Brain Dump <span>{brain.length}</span>
            </button>
          )}
        </>
      )}
      {view === "matrix" && <Matrix tasks={tasks} onToggle={toggle} />}{" "}
      {view === "recurring" && (
        <RecurringView
          tasks={state.recurring}
          onAdd={() => {
            setEditing(null);
            setDialog("task");
          }}
          onToggle={(id) =>
            setState((s) => ({
              ...s,
              recurring: s.recurring.map((r) =>
                r.id === id ? { ...r, active: !r.active } : r,
              ),
            }))
          }
        />
      )}{" "}
      {view === "completed" && (
        <Completed
          tasks={state.tasks.filter((t) => t.completed)}
          onToggle={(t) =>
            toggle({
              ...t,
              sourceId: t.id,
              origin: t.carriedFromDate ? "carried" : t.type,
              date: t.date ?? date,
            })
          }
        />
      )}{" "}
      {view === "settings" && (
        <SettingsView state={state} setState={setState} flash={flash} />
      )}
      {dialog === "task" && (
        <TaskDialog
          date={date}
          editing={editing}
          defaults={state.settings.defaultMinutes}
          onClose={() => {
            setDialog(null);
            setEditing(null);
          }}
          onSave={saveTask}
        />
      )}{" "}
      {dialog === "plan" && plan && (
        <PlanDialog
          plan={plan}
          setPlan={setPlan}
          tasks={tasks}
          onClose={() => setDialog(null)}
          onApply={applyPlan}
        />
      )}{" "}
      {dialog === "focus" && selectedFocus && (
        <FocusDialog
          task={selectedFocus}
          onClose={() => setDialog(null)}
          onComplete={() => {
            toggle(selectedFocus);
            setDialog(null);
          }}
        />
      )}
      {state.settings.onboarding && (
        <Onboarding
          onClose={() =>
            setState((s) => ({
              ...s,
              settings: { ...s.settings, onboarding: false },
            }))
          }
          onAdd={() => {
            setState((s) => ({
              ...s,
              settings: { ...s.settings, onboarding: false },
            }));
            setDialog("task");
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
          {undo && (
            <button
              onClick={() => {
                setState(undo);
                setUndo(null);
                setToast("Change undone");
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
      <div className="offline" hidden={navigator.onLine}>
        Offline — changes stay on this device
      </div>
    </div>
  );
}

function Timeline({
  tasks,
  settings,
  date,
  onToggle,
  onEdit,
  onDelete,
}: {
  tasks: DisplayTask[];
  settings: PlannerState["settings"];
  date: string;
  onToggle: (t: DisplayTask) => void;
  onEdit: (t: DisplayTask) => void;
  onDelete: (t: DisplayTask) => void;
}) {
  const hours = Array.from(
    { length: settings.dayEnd - settings.dayStart + 1 },
    (_, i) => i + settings.dayStart,
  );
  return (
    <div className="timeline">
      {isToday(date) && (
        <div
          className="now-line"
          style={{
            top: `${new Date().getHours() * 60 + new Date().getMinutes() - settings.dayStart * 60}px`,
          }}
        >
          <span>Now</span>
        </div>
      )}
      {hours.map((h) => (
        <div className="hour" key={h}>
          <time>{formatTime(minutesToTime(h * 60), settings.timeFormat)}</time>
          <button
            aria-label={`Add task at ${h}:00`}
            onClick={() => {}}
            className="hour-line"
          />
        </div>
      ))}
      {tasks.map((t) => {
        const top = timeToMinutes(t.startTime!) - settings.dayStart * 60;
        return (
          <article
            key={t.id}
            className={`time-block ${t.completed ? "completed" : ""} p-${t.priority}`}
            style={{ top, height: Math.max(34, t.estimatedMinutes) }}
          >
            <button
              className="check"
              aria-label={t.completed ? "Mark incomplete" : "Mark complete"}
              onClick={() => onToggle(t)}
            >
              {t.completed && <Check />}
            </button>
            <button className="block-body" onClick={() => onEdit(t)}>
              <strong>{t.title}</strong>
              <span>
                {formatTime(t.startTime!, settings.timeFormat)} ·{" "}
                {t.estimatedMinutes} min
              </span>
              <small>
                {label[t.origin]}
                {t.locked ? " · Locked" : ""}
              </small>
            </button>
            {t.locked && <Lock className="lock" />}
            <button
              className="more"
              aria-label={`Delete ${t.title}`}
              onClick={() => onDelete(t)}
            >
              <X />
            </button>
          </article>
        );
      })}
      {tasks.length === 0 && (
        <div className="schedule-empty">
          <Clock3 />
          <h3>A clear day</h3>
          <p>Add a time block or let Auto-Plan shape your day.</p>
        </div>
      )}
    </div>
  );
}

function BrainItem({
  task,
  onToggle,
  onSchedule,
  onDelete,
}: {
  task: DisplayTask;
  onToggle: (t: DisplayTask) => void;
  onSchedule: (t: DisplayTask) => void;
  onDelete: (t: DisplayTask) => void;
}) {
  return (
    <article className="brain-item">
      <button
        className="check"
        onClick={() => onToggle(task)}
        aria-label="Mark complete"
      >
        {task.completed && <Check />}
      </button>
      <button className="brain-body" onClick={() => onSchedule(task)}>
        <strong>{task.title}</strong>
        <span>
          {task.estimatedMinutes} min ·{" "}
          {deriveEisenhower(task.urgent, task.important)}
        </span>
      </button>
      <button
        className="icon-btn subtle"
        aria-label="Delete task"
        onClick={() => onDelete(task)}
      >
        <X />
      </button>
    </article>
  );
}

function TaskDialog({
  date,
  editing,
  defaults,
  onClose,
  onSave,
}: {
  date: string;
  editing: DisplayTask | null;
  defaults: number;
  onClose: () => void;
  onSave: (d: TaskDraft) => void;
}) {
  const [type, setType] = useState<Task["type"] | RecurringTask["type"]>(
    editing?.origin === "carried" ? "one-off" : (editing?.origin ?? "one-off"),
  );
  const [title, setTitle] = useState(editing?.title ?? "");
  const [advanced, setAdvanced] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          onSave({
            type,
            title,
            notes: String(fd.get("notes")),
            date: String(fd.get("date")),
            startTime: String(fd.get("time")),
            estimatedMinutes: Number(fd.get("duration")),
            priority: fd.get("priority") as Task["priority"],
            preferredTime: fd.get("preferred") as Task["preferredTime"],
            urgent: fd.get("urgent") === "on",
            important: fd.get("important") === "on",
            locked: fd.get("locked") === "on",
            recurrence: {
              frequency: (type === "daily-routine"
                ? "daily"
                : fd.get(
                    "frequency",
                  )) as RecurringTask["recurrence"]["frequency"],
              startDate: String(fd.get("date")),
              daysOfWeek: [1, 2, 3, 4, 5],
            },
          });
        }}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">Task details</span>
            <h2>{editing ? "Edit task" : "Add something to your day"}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="segmented">
          {(
            ["one-off", "recurring", "daily-routine", "brain-dump"] as const
          ).map((x) => (
            <button
              type="button"
              className={type === x ? "active" : ""}
              onClick={() => setType(x)}
              key={x}
            >
              {x === "one-off"
                ? "One-off"
                : x === "recurring"
                  ? "Repeating"
                  : x === "daily-routine"
                    ? "Routine"
                    : "Brain dump"}
            </button>
          ))}
        </div>
        <label>
          Title
          <input
            ref={ref}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
          />
        </label>
        <div className="form-row">
          <label>
            Date
            <input
              name="date"
              type="date"
              defaultValue={editing?.date ?? date}
            />
          </label>
          <label>
            Start time
            <input
              name="time"
              type="time"
              defaultValue={editing?.startTime ?? ""}
            />
          </label>
          <label>
            Duration
            <input
              name="duration"
              type="number"
              min="5"
              step="5"
              defaultValue={editing?.estimatedMinutes ?? defaults}
            />
          </label>
        </div>
        {(type === "recurring" || type === "daily-routine") && (
          <label>
            Repeats
            <select
              name="frequency"
              defaultValue={type === "daily-routine" ? "daily" : "weekly"}
            >
              <option value="daily">Every day</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Every week</option>
              <option value="selected-days">Selected weekdays</option>
              <option value="monthly">Every month</option>
            </select>
          </label>
        )}
        <button
          type="button"
          className="advanced-toggle"
          onClick={() => setAdvanced(!advanced)}
        >
          Advanced details <ChevronRight className={advanced ? "rotate" : ""} />
        </button>
        {advanced && (
          <div className="advanced">
            <label>
              Notes
              <textarea name="notes" defaultValue={editing?.notes} />
            </label>
            <div className="form-row">
              <label>
                Priority
                <select
                  name="priority"
                  defaultValue={editing?.priority ?? "medium"}
                >
                  <option>low</option>
                  <option>medium</option>
                  <option>high</option>
                  <option>critical</option>
                </select>
              </label>
              <label>
                Preferred time
                <select
                  name="preferred"
                  defaultValue={editing?.preferredTime ?? "any"}
                >
                  <option value="any">Any time</option>
                  <option value="early-morning">Early morning</option>
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                </select>
              </label>
            </div>
            <div className="checks">
              <label>
                <input
                  name="urgent"
                  type="checkbox"
                  defaultChecked={editing?.urgent}
                />
                Urgent
              </label>
              <label>
                <input
                  name="important"
                  type="checkbox"
                  defaultChecked={editing?.important}
                />
                Important
              </label>
              <label>
                <input
                  name="locked"
                  type="checkbox"
                  defaultChecked={editing?.locked}
                />
                Lock time
              </label>
            </div>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="primary">Save task</button>
        </div>
      </form>
    </div>
  );
}

function PlanDialog({
  plan,
  setPlan,
  tasks,
  onClose,
  onApply,
}: {
  plan: { suggestions: PlanSuggestion[]; unscheduled: DisplayTask[] };
  setPlan: (p: {
    suggestions: PlanSuggestion[];
    unscheduled: DisplayTask[];
  }) => void;
  tasks: DisplayTask[];
  onClose: () => void;
  onApply: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal plan-modal">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Conflict-free preview</span>
            <h2>Your proposed plan</h2>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X />
          </button>
        </div>
        <p className="muted">
          Nothing changes until you apply the plan. Locked and completed tasks
          stay exactly where they are.
        </p>
        <div className="plan-list">
          {plan.suggestions.map((s) => {
            const t = tasks.find((x) => x.id === s.taskId)!;
            return (
              <label className="plan-row" key={s.taskId}>
                <input
                  type="checkbox"
                  checked={s.selected}
                  onChange={() =>
                    setPlan({
                      ...plan,
                      suggestions: plan.suggestions.map((x) =>
                        x.taskId === s.taskId
                          ? { ...x, selected: !x.selected }
                          : x,
                      ),
                    })
                  }
                />
                <time>{s.startTime}</time>
                <span>
                  <strong>{t.title}</strong>
                  <small>{s.reason}</small>
                </span>
                <button
                  className="icon-btn"
                  aria-label="Lock proposed placement"
                  onClick={(e) => {
                    e.preventDefault();
                    setPlan({
                      ...plan,
                      suggestions: plan.suggestions.map((x) =>
                        x.taskId === s.taskId ? { ...x, locked: !x.locked } : x,
                      ),
                    });
                  }}
                >
                  {s.locked ? <Lock /> : <MoreHorizontal />}
                </button>
              </label>
            );
          })}
          {plan.suggestions.length === 0 && (
            <Empty
              icon={<Sparkles />}
              title="Nothing to place"
              body="Add unscheduled tasks to build a plan."
            />
          )}
        </div>
        {plan.unscheduled.length > 0 && (
          <div className="warning">
            <strong>{plan.unscheduled.length} couldn't fit</strong>
            <span>
              {plan.unscheduled.map((x) => x.title).join(", ")} will remain in
              the Brain Dump.
            </span>
          </div>
        )}
        <div className="modal-actions">
          <button className="secondary" onClick={onClose}>
            Keep current day
          </button>
          <button className="primary" onClick={onApply}>
            Apply selected ({plan.suggestions.filter((x) => x.selected).length})
          </button>
        </div>
      </div>
    </div>
  );
}

function Matrix({
  tasks,
  onToggle,
}: {
  tasks: DisplayTask[];
  onToggle: (t: DisplayTask) => void;
}) {
  const groups: [ReturnType<typeof deriveEisenhower>, string, string][] = [
    ["do", "Do first", "Urgent · Important"],
    ["schedule", "Schedule", "Important · Not urgent"],
    ["delegate", "Delegate", "Urgent · Not important"],
    ["reconsider", "Reconsider", "Not urgent · Not important"],
  ];
  return (
    <main className="page">
      <div className="page-head">
        <span className="eyebrow">Priorities</span>
        <h1>Eisenhower Matrix</h1>
        <p>See the trade-offs, then decide what deserves your time.</p>
      </div>
      <div className="matrix">
        {groups.map(([id, title, sub]) => (
          <section key={id} className={`quadrant q-${id}`}>
            <div>
              <h2>{title}</h2>
              <span>{sub}</span>
            </div>
            {tasks
              .filter((t) => deriveEisenhower(t.urgent, t.important) === id)
              .map((t) => (
                <BrainItem
                  key={t.id}
                  task={t}
                  onToggle={onToggle}
                  onSchedule={() => {}}
                  onDelete={() => {}}
                />
              ))}
            {!tasks.some(
              (t) => deriveEisenhower(t.urgent, t.important) === id,
            ) && <p className="muted">No tasks here</p>}
          </section>
        ))}
      </div>
    </main>
  );
}
function RecurringView({
  tasks,
  onAdd,
  onToggle,
}: {
  tasks: RecurringTask[];
  onAdd: () => void;
  onToggle: (id: string) => void;
}) {
  return (
    <main className="page">
      <div className="page-head split">
        <div>
          <span className="eyebrow">Rhythms</span>
          <h1>Repeating tasks</h1>
          <p>Definitions are resolved only when you view a date.</p>
        </div>
        <button className="primary" onClick={onAdd}>
          <CirclePlus />
          New repeating task
        </button>
      </div>
      <div className="table-list">
        {tasks.map((t) => (
          <article key={t.id}>
            <span className={`source-badge ${t.type}`}>
              {t.type === "daily-routine" ? "Routine" : "Repeating"}
            </span>
            <div>
              <strong>{t.title}</strong>
              <p>
                {t.recurrence.frequency.replace("-", " ")} ·{" "}
                {t.estimatedMinutes} min
              </p>
            </div>
            <button className="secondary" onClick={() => onToggle(t.id)}>
              {t.active ? "Pause" : "Resume"}
            </button>
          </article>
        ))}
        {!tasks.length && (
          <Empty
            icon={<RefreshCw />}
            title="No repeating tasks yet"
            body="Create a routine or a recurring task to see it on matching dates."
          />
        )}
      </div>
    </main>
  );
}
function Completed({
  tasks,
  onToggle,
}: {
  tasks: Task[];
  onToggle: (t: Task) => void;
}) {
  return (
    <main className="page">
      <div className="page-head">
        <span className="eyebrow">Archive</span>
        <h1>Completed tasks</h1>
        <p>A quiet record of work finished.</p>
      </div>
      <div className="table-list">
        {tasks.map((t) => (
          <article key={t.id}>
            <Check />
            <div>
              <strong>{t.title}</strong>
              <p>
                {t.date ?? "No date"} · {t.estimatedMinutes} min
              </p>
            </div>
            <button className="secondary" onClick={() => onToggle(t)}>
              Restore
            </button>
          </article>
        ))}
        {!tasks.length && (
          <Empty
            icon={<Archive />}
            title="Nothing completed yet"
            body="Completed tasks will collect here."
          />
        )}
      </div>
    </main>
  );
}
function SettingsView({
  state,
  setState,
  flash,
}: {
  state: PlannerState;
  setState: (s: PlannerState) => void;
  flash: (s: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const patch = (p: Partial<PlannerState["settings"]>) =>
    setState({ ...state, settings: { ...state.settings, ...p } });
  return (
    <main className="page settings-page">
      <div className="page-head">
        <span className="eyebrow">Preferences & data</span>
        <h1>Settings</h1>
        <p>
          Your planner stays private in this browser. Export regular backups.
        </p>
      </div>
      <section>
        <h2>Appearance & schedule</h2>
        <div className="settings-grid">
          <label>
            Theme
            <select
              value={state.settings.theme}
              onChange={(e) =>
                patch({ theme: e.target.value as typeof state.settings.theme })
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Time format
            <select
              value={state.settings.timeFormat}
              onChange={(e) =>
                patch({ timeFormat: e.target.value as "12" | "24" })
              }
            >
              <option value="12">12-hour</option>
              <option value="24">24-hour</option>
            </select>
          </label>
          <label>
            Day starts
            <input
              type="number"
              min="0"
              max="22"
              value={state.settings.dayStart}
              onChange={(e) => patch({ dayStart: Number(e.target.value) })}
            />
          </label>
          <label>
            Day ends
            <input
              type="number"
              min={state.settings.dayStart + 1}
              max="24"
              value={state.settings.dayEnd}
              onChange={(e) => patch({ dayEnd: Number(e.target.value) })}
            />
          </label>
          <label>
            Default duration
            <input
              type="number"
              min="5"
              step="5"
              value={state.settings.defaultMinutes}
              onChange={(e) =>
                patch({ defaultMinutes: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Break duration
            <input
              type="number"
              min="0"
              step="5"
              value={state.settings.breakMinutes}
              onChange={(e) => patch({ breakMinutes: Number(e.target.value) })}
            />
          </label>
        </div>
      </section>
      <section>
        <h2>Your data</h2>
        <div className="data-actions">
          <button
            className="secondary"
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(state, null, 2)], {
                  type: "application/json",
                }),
              );
              a.download = `stillday-backup-${localDate()}.json`;
              a.click();
              flash("Backup downloaded");
            }}
          >
            <Download />
            Export backup
          </button>
          <button className="secondary" onClick={() => file.current?.click()}>
            <Upload />
            Restore backup
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept="application/json"
            onChange={async (e) => {
              try {
                const f = e.target.files?.[0];
                if (f) {
                  setState(validateImport(await f.text()));
                  flash("Backup restored");
                }
              } catch (err) {
                flash(err instanceof Error ? err.message : "Import failed");
              }
            }}
          />
          <button
            className="secondary"
            onClick={() => {
              if (
                confirm("Restore preference defaults? Your tasks will remain.")
              )
                setState({ ...state, settings: defaultState().settings });
            }}
          >
            <RotateCcw />
            Restore preferences
          </button>
          <button
            className="danger"
            onClick={() => {
              if (
                confirm(
                  "Clear every task and preference stored in this browser? This cannot be undone unless you exported a backup.",
                )
              )
                setState(defaultState());
            }}
          >
            Clear all data
          </button>
        </div>
      </section>
    </main>
  );
}
function FocusDialog({
  task,
  onClose,
  onComplete,
}: {
  task: DisplayTask;
  onClose: () => void;
  onComplete: () => void;
}) {
  const key = "stillday-focus";
  const [running, setRunning] = useState(false),
    [remaining, setRemaining] = useState(() => {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw).remaining : task.estimatedMinutes * 60;
    });
  useEffect(() => {
    localStorage.setItem(
      key,
      JSON.stringify({ taskId: task.id, remaining, running }),
    );
    if (!running) return;
    const i = setInterval(
      () => setRemaining((r: number) => Math.max(0, r - 1)),
      1000,
    );
    return () => clearInterval(i);
  }, [running, remaining, task.id]);
  return (
    <div className="modal-backdrop focus-backdrop">
      <div className="focus-dialog">
        <button className="icon-btn close-focus" onClick={onClose}>
          <X />
        </button>
        <span className="eyebrow">Focus mode</span>
        <h1>{task.title}</h1>
        <p>{task.notes || "One thing at a time."}</p>
        <div className="timer">
          {String(Math.floor(remaining / 60)).padStart(2, "0")}:
          {String(remaining % 60).padStart(2, "0")}
        </div>
        <div className="focus-controls">
          <button
            className="primary round"
            onClick={() => setRunning(!running)}
          >
            {running ? <Clock3 /> : <Play />}
            {running ? "Pause" : "Start"}
          </button>
          <button
            className="secondary"
            onClick={() => {
              setRunning(false);
              setRemaining(task.estimatedMinutes * 60);
            }}
          >
            <RotateCcw />
            Reset
          </button>
        </div>
        <button className="complete-focus" onClick={onComplete}>
          <Check />
          Complete task
        </button>
      </div>
    </div>
  );
}
function Onboarding({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal onboarding">
        <button
          className="icon-btn dismiss"
          aria-label="Dismiss welcome"
          onClick={onClose}
        >
          <X />
        </button>
        <span className="brand-mark large">
          <Check />
        </span>
        <span className="eyebrow">Welcome to Stillday</span>
        <h1>Give your day some shape.</h1>
        <p>
          Capture loose thoughts in the Brain Dump, place fixed commitments on
          the schedule, then let Auto-Plan find calm gaps for the rest.
        </p>
        <div className="onboarding-steps">
          <span>
            <b>1</b>Capture
          </span>
          <span>
            <b>2</b>Prioritise
          </span>
          <span>
            <b>3</b>Plan
          </span>
        </div>
        <button className="primary wide" onClick={onAdd}>
          Add my first task
        </button>
        <button className="text-btn" onClick={onClose}>
          Explore on my own
        </button>
      </div>
    </div>
  );
}
function Empty({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="empty">
      {icon}
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}
