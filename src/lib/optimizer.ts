import { minutesToTime, timeToMinutes } from "./dates";
import type { DisplayTask, PlanSuggestion } from "../types";
const weight = { critical: 40, high: 25, medium: 10, low: 0 };
export function autoPlan(
  tasks: DisplayTask[],
  dayStart: number,
  dayEnd: number,
  nowMinutes?: number,
) {
  const fixed = tasks
    .filter((t) => t.startTime)
    .map((t) => ({
      start: timeToMinutes(t.startTime!),
      end: timeToMinutes(t.startTime!) + t.estimatedMinutes,
    }));
  const candidates = tasks
    .filter((t) => !t.completed && !t.startTime)
    .sort(
      (a, b) =>
        weight[b.priority] +
          (b.urgent ? 20 : 0) +
          (b.important ? 10 : 0) -
          (weight[a.priority] + (a.urgent ? 20 : 0) + (a.important ? 10 : 0)) ||
        a.id.localeCompare(b.id),
    );
  const placed: PlanSuggestion[] = [];
  const unscheduled: DisplayTask[] = [];
  for (const task of candidates) {
    const preferred =
      task.preferredTime === "early-morning"
        ? dayStart * 60
        : task.preferredTime === "morning"
          ? Math.max(dayStart * 60, 8 * 60)
          : task.preferredTime === "afternoon"
            ? Math.max(dayStart * 60, 12 * 60)
            : task.preferredTime === "evening"
              ? Math.max(dayStart * 60, 17 * 60)
              : dayStart * 60;
    let cursor = Math.max(preferred, nowMinutes ?? dayStart * 60);
    cursor = Math.ceil(cursor / 15) * 15;
    while (
      cursor + task.estimatedMinutes <= dayEnd * 60 &&
      fixed.some(
        (b) => cursor < b.end && cursor + task.estimatedMinutes > b.start,
      )
    )
      cursor += 15;
    if (cursor + task.estimatedMinutes > dayEnd * 60) {
      unscheduled.push(task);
      continue;
    }
    fixed.push({ start: cursor, end: cursor + task.estimatedMinutes });
    placed.push({
      taskId: task.id,
      startTime: minutesToTime(cursor),
      reason: `Fits a ${task.estimatedMinutes}-minute gap${task.urgent ? " and prioritises urgent work" : ""}.`,
      selected: true,
      locked: false,
    });
  }
  return { suggestions: placed, unscheduled };
}
