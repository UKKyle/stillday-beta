import { Check, Clock3, Lock, X } from "lucide-react";
import {
  formatTime,
  isToday,
  minutesToTime,
  timeToMinutes,
} from "../../lib/dates";
import {
  deriveEisenhower,
  type DisplayTask,
  type PlannerState,
} from "../../types";
const label: Record<DisplayTask["origin"], string> = {
  "one-off": "One-off",
  "brain-dump": "Brain dump",
  recurring: "Repeating",
  "daily-routine": "Routine",
  carried: "Carried",
};
export function Timeline({
  tasks,
  settings,
  date,
  onToggle,
  onEdit,
  onDelete,
  onDropTask,
  onResize,
}: {
  tasks: DisplayTask[];
  settings: PlannerState["settings"];
  date: string;
  onToggle: (t: DisplayTask) => void;
  onEdit: (t: DisplayTask) => void;
  onDelete: (t: DisplayTask) => void;
  onDropTask: (id: string, time: string) => void;
  onResize: (t: DisplayTask, delta: number) => void;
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
        <div
          className="hour"
          key={h}
          onDragOver={(e) => {
            e.preventDefault();
            e.currentTarget.classList.add("drop-active");
          }}
          onDragLeave={(e) => e.currentTarget.classList.remove("drop-active")}
          onDrop={(e) => {
            e.preventDefault();
            e.currentTarget.classList.remove("drop-active");
            const id = e.dataTransfer.getData("text/task-id");
            if (id) onDropTask(id, minutesToTime(h * 60));
          }}
        >
          <time>{formatTime(minutesToTime(h * 60), settings.timeFormat)}</time>
          <div aria-label={`Drop tasks at ${h}:00`} className="hour-line" />
        </div>
      ))}
      {tasks.map((t) => {
        const top = timeToMinutes(t.startTime!) - settings.dayStart * 60;
        const movable =
          !t.locked && ["one-off", "brain-dump", "carried"].includes(t.origin);
        return (
          <article
            key={t.id}
            className={`time-block ${t.completed ? "completed" : ""} p-${t.priority}`}
            style={{ top, height: Math.max(44, t.estimatedMinutes) }}
            draggable={movable}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/task-id", t.sourceId);
              e.dataTransfer.effectAllowed = "move";
            }}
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
            {!t.locked && (
              <div className="resize-actions" aria-label="Duration controls">
                <button
                  aria-label={`Reduce ${t.title} by 15 minutes`}
                  onClick={() => onResize(t, -15)}
                >
                  −
                </button>
                <button
                  aria-label={`Increase ${t.title} by 15 minutes`}
                  onClick={() => onResize(t, 15)}
                >
                  +
                </button>
              </div>
            )}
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
export function BrainItem({
  task,
  onToggle,
  onSchedule,
  onDelete,
  onReorder,
}: {
  task: DisplayTask;
  onToggle: (t: DisplayTask) => void;
  onSchedule: (t: DisplayTask) => void;
  onDelete: (t: DisplayTask) => void;
  onReorder?: (active: string, over: string) => void;
}) {
  return (
    <article
      className="brain-item"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/task-id", task.sourceId);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        if (onReorder) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        const active = e.dataTransfer.getData("text/task-id");
        if (active && onReorder) onReorder(active, task.sourceId);
      }}
    >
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
