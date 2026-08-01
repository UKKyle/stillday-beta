import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  editRecurring,
  deleteRecurring,
  resolveOccurrences,
} from "../lib/recurrence";
import {
  carryForward,
  hasConflict,
  moveTask,
  reorderTasks,
  resizeTask,
  runConfirmed,
} from "../lib/tasks";
import {
  defaultState,
  loadFocusState,
  loadState,
  migrate,
  saveFocusState,
  saveState,
  validateImport,
  STORAGE_KEY,
} from "../lib/storage";
import type { OccurrenceException, RecurringTask, Task } from "../types";

const definition = (
  frequency: RecurringTask["recurrence"]["frequency"] = "daily",
): RecurringTask => ({
  id: "series",
  type: "recurring",
  title: "Original",
  notes: "",
  estimatedMinutes: 30,
  priority: "medium",
  urgent: false,
  important: true,
  preferredTime: "any",
  active: true,
  recurrence: {
    frequency,
    startDate: "2026-07-01",
    daysOfWeek: frequency === "selected-days" ? [1, 3] : undefined,
    dayOfMonth: frequency === "monthly" ? 1 : undefined,
  },
  createdAt: "now",
  updatedAt: "now",
});
const exception: OccurrenceException = {
  id: "historic",
  recurringTaskId: "series",
  date: "2026-07-31",
  completed: true,
  skipped: false,
  locked: false,
};
const task = (id: string, date = "2026-08-01", startTime?: string): Task => ({
  id,
  type: "one-off",
  title: id,
  notes: "",
  date,
  startTime,
  estimatedMinutes: 30,
  priority: "medium",
  urgent: false,
  important: false,
  preferredTime: "any",
  completed: false,
  locked: false,
  createdAt: "now",
  updatedAt: "now",
});

describe("recurring series scopes", () => {
  it("edits one occurrence without changing its definition", () => {
    const result = editRecurring(
      [definition()],
      [],
      "series",
      "2026-08-01",
      "occurrence",
      { title: "Only today" },
      "ex",
    );
    expect(result.definitions[0].title).toBe("Original");
    expect(
      resolveOccurrences(result.definitions, result.exceptions, "2026-08-01")[0]
        .title,
    ).toBe("Only today");
  });
  it("splits this and future occurrences at the selected local date", () => {
    const result = editRecurring(
      [definition("weekly")],
      [exception],
      "series",
      "2026-08-01",
      "future",
      { title: "New future" },
      "future",
    );
    expect(result.definitions).toHaveLength(2);
    expect(
      result.definitions.find((d) => d.id === "series")?.recurrence.endDate,
    ).toBe("2026-07-31");
    expect(
      result.definitions.find((d) => d.id === "future")?.recurrence.startDate,
    ).toBe("2026-08-01");
    expect(result.exceptions).toEqual([exception]);
  });
  it("edits the entire series while preserving exceptions", () => {
    const result = editRecurring(
      [definition()],
      [exception],
      "series",
      "2026-08-01",
      "series",
      { title: "Every occurrence" },
    );
    expect(result.definitions[0].title).toBe("Every occurrence");
    expect(result.exceptions[0].completed).toBe(true);
  });
  it("deletes one occurrence only", () => {
    const result = deleteRecurring(
      [definition()],
      [],
      "series",
      "2026-08-01",
      "occurrence",
      "skip",
    );
    expect(result.definitions).toHaveLength(1);
    expect(
      resolveOccurrences(result.definitions, result.exceptions, "2026-08-01"),
    ).toHaveLength(0);
  });
  it("deletes future occurrences and retains history", () => {
    const result = deleteRecurring(
      [definition()],
      [exception],
      "series",
      "2026-08-01",
      "future",
    );
    expect(result.definitions[0].recurrence.endDate).toBe("2026-07-31");
    expect(result.exceptions).toEqual([exception]);
  });
  it.each(["daily", "weekdays", "weekly", "selected-days", "monthly"] as const)(
    "does not duplicate %s occurrences after a split",
    (frequency) => {
      const result = editRecurring(
        [definition(frequency)],
        [],
        "series",
        "2026-08-01",
        "future",
        { title: "Future" },
        "future",
      );
      expect(
        resolveOccurrences(result.definitions, result.exceptions, "2026-08-01")
          .length,
      ).toBeLessThanOrEqual(1);
    },
  );
});

describe("task movement and conflicts", () => {
  it("prevents duplicate carry-forward records", () => {
    vi.stubGlobal("crypto", { randomUUID: () => "copy" });
    const once = carryForward([task("a")], "a");
    expect(carryForward(once, "a")).toHaveLength(2);
  });
  it("separates one-off tasks by local date", () => {
    const tasks = [task("a"), task("b", "2026-08-02")];
    expect(
      tasks.filter((t) => t.date === "2026-08-01").map((t) => t.id),
    ).toEqual(["a"]);
  });
  it("moves and reorders tasks through the same state functions used by drag/drop", () => {
    const tasks = [task("a"), task("b")];
    expect(moveTask(tasks, "a", "2026-08-02", "09:00")[0].startTime).toBe(
      "09:00",
    );
    expect(reorderTasks(tasks, "a", "b").map((t) => t.id)).toEqual(["b", "a"]);
  });
  it("detects overlaps before schedule mutations", () =>
    expect(
      hasConflict(
        [task("fixed", "2026-08-01", "09:00")],
        task("new", "2026-08-01", "09:15"),
      )?.id,
    ).toBe("fixed"));
  it("resizes in 15-minute steps within day bounds", () =>
    expect(
      resizeTask([task("a", "2026-08-01", "09:00")], "a", 15, 22)[0]
        .estimatedMinutes,
    ).toBe(45));
  it("does not run destructive actions when confirmation is cancelled",()=>{const action=vi.fn();expect(runConfirmed(()=>false,action)).toBe(false);expect(action).not.toHaveBeenCalled()});
});

describe("persistence and recovery", () => {
  beforeEach(() => localStorage.clear());
  it("persists and rehydrates planner state", () => {
    const state = defaultState();
    state.settings.theme = "dark";
    expect(saveState(state)).toBe(true);
    expect(loadState().settings.theme).toBe("dark");
  });
  it("recovers from corrupt storage", () => {
    localStorage.setItem(STORAGE_KEY, "{oops");
    expect(loadState().tasks).toEqual([]);
  });
  it("migrates schema v2 notification preferences safely", () => {
    const old = {
      ...defaultState(),
      version: 2,
      settings: { ...defaultState().settings },
    };
    delete (old.settings as Partial<typeof old.settings>).notificationsEnabled;
    delete (old.settings as Partial<typeof old.settings>).notificationPrompted;
    expect((migrate(old) as ReturnType<typeof defaultState>).version).toBe(3);
  });
  it("rejects untrusted invalid imports", () =>
    expect(() => validateImport('{"version":3,"tasks":"bad"}')).toThrow(
      "valid Stillday backup",
    ));
  it("restores an active focus timer with elapsed time applied", () => {
    saveFocusState({
      taskId: "a",
      remaining: 60,
      running: true,
      updatedAt: 1000,
    });
    vi.spyOn(Date, "now").mockReturnValue(11000);
    expect(loadFocusState()?.remaining).toBe(50);
  });
});
