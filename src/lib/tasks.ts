import { addDays, timeToMinutes } from "./dates";
import type { Task } from "../types";

export function hasConflict(
  tasks: Task[],
  candidate: Pick<Task, "id" | "date" | "startTime" | "estimatedMinutes">,
) {
  if (!candidate.date || !candidate.startTime) return undefined;
  const start = timeToMinutes(candidate.startTime),
    end = start + candidate.estimatedMinutes;
  return tasks.find(
    (t) =>
      t.id !== candidate.id &&
      t.date === candidate.date &&
      t.startTime &&
      start < timeToMinutes(t.startTime) + t.estimatedMinutes &&
      end > timeToMinutes(t.startTime),
  );
}
export function moveTask(
  tasks: Task[],
  id: string,
  date: string,
  startTime?: string,
) {
  return tasks.map((t) =>
    t.id === id
      ? { ...t, date, startTime, updatedAt: new Date().toISOString() }
      : t,
  );
}
export function resizeTask(
  tasks: Task[],
  id: string,
  delta: number,
  dayEnd: number,
) {
  return tasks.map((t) => {
    if (t.id !== id) return t;
    const duration = Math.min(8 * 60, Math.max(15, t.estimatedMinutes + delta));
    if (t.startTime && timeToMinutes(t.startTime) + duration > dayEnd * 60)
      return t;
    return {
      ...t,
      estimatedMinutes: duration,
      updatedAt: new Date().toISOString(),
    };
  });
}
export function reorderTasks(tasks: Task[], activeId: string, overId: string) {
  const from = tasks.findIndex((t) => t.id === activeId),
    to = tasks.findIndex((t) => t.id === overId);
  if (from < 0 || to < 0 || from === to) return tasks;
  const next = [...tasks],
    [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
export function carryForward(tasks: Task[], id: string) {
  const source = tasks.find((t) => t.id === id);
  if (!source?.date) return tasks;
  const tomorrow = addDays(source.date, 1);
  if (
    tasks.some(
      (t) =>
        t.carriedFromDate === source.date &&
        t.date === tomorrow &&
        t.title === source.title,
    )
  )
    return tasks;
  const now = new Date().toISOString();
  return [
    ...tasks,
    {
      ...source,
      id: crypto.randomUUID(),
      date: tomorrow,
      startTime: undefined,
      completed: false,
      carriedFromDate: source.date,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
export function runConfirmed(confirmAction:()=>boolean, action:()=>void){if(!confirmAction())return false;action();return true}
