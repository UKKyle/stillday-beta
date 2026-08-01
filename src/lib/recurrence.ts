import { addDays, parseDate } from "./dates";
import type { DisplayTask, OccurrenceException, RecurringTask } from "../types";

export type SeriesScope = "occurrence" | "future" | "series";
export type RecurringChanges = Partial<
  Omit<RecurringTask, "id" | "createdAt" | "updatedAt" | "recurrence">
> & { recurrence?: Partial<RecurringTask["recurrence"]> };

export function occursOn(task: RecurringTask, date: string) {
  if (
    !task.active ||
    date < task.recurrence.startDate ||
    (task.recurrence.endDate && date > task.recurrence.endDate)
  )
    return false;
  const d = parseDate(date),
    start = parseDate(task.recurrence.startDate),
    day = d.getDay();
  switch (task.recurrence.frequency) {
    case "daily":
      return true;
    case "weekdays":
      return day >= 1 && day <= 5;
    case "weekly":
      return day === start.getDay();
    case "selected-days":
      return task.recurrence.daysOfWeek?.includes(day) ?? false;
    case "monthly":
      return d.getDate() === (task.recurrence.dayOfMonth ?? start.getDate());
  }
}

export function resolveOccurrences(
  defs: RecurringTask[],
  exceptions: OccurrenceException[],
  date: string,
): DisplayTask[] {
  const seen = new Set<string>();
  return defs
    .filter((t) => occursOn(t, date))
    .flatMap((task) => {
      const key = `${task.id}:${date}`;
      if (seen.has(key)) return [];
      seen.add(key);
      const ex = exceptions.find(
        (e) => e.recurringTaskId === task.id && e.date === date,
      );
      if (ex?.skipped) return [];
      return [
        {
          id: key,
          sourceId: task.id,
          origin: task.type,
          title: ex?.title ?? task.title,
          notes: ex?.notes ?? task.notes,
          date,
          startTime: ex?.startTime ?? task.defaultStartTime,
          estimatedMinutes: ex?.estimatedMinutes ?? task.estimatedMinutes,
          priority: ex?.priority ?? task.priority,
          urgent: ex?.urgent ?? task.urgent,
          important: ex?.important ?? task.important,
          preferredTime: ex?.preferredTime ?? task.preferredTime,
          completed: ex?.completed ?? false,
          locked: ex?.locked ?? false,
        },
      ];
    });
}

const updated = () => new Date().toISOString();
const mergeDefinition = (
  task: RecurringTask,
  changes: RecurringChanges,
): RecurringTask => ({
  ...task,
  ...changes,
  recurrence: { ...task.recurrence, ...changes.recurrence },
  updatedAt: updated(),
});

export function editRecurring(
  defs: RecurringTask[],
  exceptions: OccurrenceException[],
  taskId: string,
  date: string,
  scope: SeriesScope,
  changes: RecurringChanges,
  newId: string = crypto.randomUUID(),
) {
  const task = defs.find((item) => item.id === taskId);
  if (!task) return { definitions: defs, exceptions };
  if (scope === "occurrence") {
    const existing = exceptions.find(
      (e) => e.recurringTaskId === taskId && e.date === date,
    );
    const exception: OccurrenceException = {
      id: existing?.id ?? newId,
      recurringTaskId: taskId,
      date,
      completed: existing?.completed ?? false,
      skipped: false,
      locked: existing?.locked ?? false,
      title: changes.title,
      notes: changes.notes,
      estimatedMinutes: changes.estimatedMinutes,
      priority: changes.priority,
      urgent: changes.urgent,
      important: changes.important,
      preferredTime: changes.preferredTime,
      startTime: changes.defaultStartTime,
    };
    return {
      definitions: defs,
      exceptions: [
        ...exceptions.filter(
          (e) => !(e.recurringTaskId === taskId && e.date === date),
        ),
        exception,
      ],
    };
  }
  if (scope === "series")
    return {
      definitions: defs.map((item) =>
        item.id === taskId ? mergeDefinition(item, changes) : item,
      ),
      exceptions,
    };
  const split: RecurringTask = mergeDefinition(
    {
      ...task,
      id: newId,
      createdAt: updated(),
      recurrence: {
        ...task.recurrence,
        startDate: date,
        endDate: task.recurrence.endDate,
      },
    },
    changes,
  );
  const prior = mergeDefinition(task, {
    recurrence: { endDate: addDays(date, -1) },
  });
  return {
    definitions: [...defs.filter((item) => item.id !== taskId), prior, split],
    exceptions,
  };
}

export function deleteRecurring(
  defs: RecurringTask[],
  exceptions: OccurrenceException[],
  taskId: string,
  date: string,
  scope: SeriesScope,
  exceptionId: string = crypto.randomUUID(),
) {
  if (scope === "occurrence")
    return {
      definitions: defs,
      exceptions: [
        ...exceptions.filter(
          (e) => !(e.recurringTaskId === taskId && e.date === date),
        ),
        {
          id: exceptionId,
          recurringTaskId: taskId,
          date,
          completed: false,
          skipped: true,
          locked: false,
        },
      ],
    };
  if (scope === "series")
    return {
      definitions: defs.filter((item) => item.id !== taskId),
      exceptions,
    };
  return {
    definitions: defs.map((item) =>
      item.id === taskId
        ? mergeDefinition(item, { recurrence: { endDate: addDays(date, -1) } })
        : item,
    ),
    exceptions,
  };
}
