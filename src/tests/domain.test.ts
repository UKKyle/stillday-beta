import { describe, expect, it } from "vitest";
import { addDays, localDate } from "../lib/dates";
import { autoPlan } from "../lib/optimizer";
import { occursOn, resolveOccurrences } from "../lib/recurrence";
import {
  deriveEisenhower,
  type DisplayTask,
  type RecurringTask,
} from "../types";
const recurring = (
  frequency: RecurringTask["recurrence"]["frequency"],
  extra: Partial<RecurringTask["recurrence"]> = {},
): RecurringTask => ({
  id: "r1",
  type: "recurring",
  title: "Review",
  notes: "",
  estimatedMinutes: 30,
  priority: "medium",
  urgent: false,
  important: true,
  preferredTime: "any",
  active: true,
  recurrence: { frequency, startDate: "2026-08-01", ...extra },
  createdAt: "",
  updatedAt: "",
});
describe("recurrence", () => {
  it("resolves one occurrence per definition and date", () => {
    const r = recurring("daily");
    expect(resolveOccurrences([r], [], "2026-08-02")[0].id).toBe(
      "r1:2026-08-02",
    );
  });
  it("matches selected weekdays only", () => {
    const r = recurring("selected-days", { daysOfWeek: [1, 3] });
    expect(occursOn(r, "2026-08-03")).toBe(true);
    expect(occursOn(r, "2026-08-04")).toBe(false);
  });
  it("stores completion per date", () => {
    const r = recurring("daily");
    expect(
      resolveOccurrences(
        [r],
        [
          {
            id: "e",
            recurringTaskId: "r1",
            date: "2026-08-02",
            completed: true,
            skipped: false,
            locked: false,
          },
        ],
        "2026-08-02",
      )[0].completed,
    ).toBe(true);
    expect(resolveOccurrences([r], [], "2026-08-03")[0].completed).toBe(false);
  });
});
describe("planner", () => {
  const task = (
    id: string,
    mins: number,
    startTime?: string,
    locked = false,
  ): DisplayTask => ({
    id,
    sourceId: id,
    origin: "one-off",
    title: id,
    notes: "",
    date: localDate(),
    startTime,
    estimatedMinutes: mins,
    priority: "medium",
    urgent: false,
    important: false,
    preferredTime: "any",
    completed: false,
    locked,
  });
  it("avoids locked blocks and overlaps", () =>
    expect(
      autoPlan([task("locked", 60, "09:00", true), task("a", 60)], 8, 12)
        .suggestions[0].startTime,
    ).toBe("08:00"));
  it("reports tasks that do not fit", () =>
    expect(autoPlan([task("huge", 300)], 8, 9).unscheduled).toHaveLength(1));
  it("avoids past time", () =>
    expect(autoPlan([task("a", 30)], 6, 22, 721).suggestions[0].startTime).toBe(
      "12:15",
    ));
});
describe("utilities", () => {
  it("derives matrix categories", () => {
    expect(deriveEisenhower(true, true)).toBe("do");
    expect(deriveEisenhower(false, true)).toBe("schedule");
    expect(deriveEisenhower(true, false)).toBe("delegate");
    expect(deriveEisenhower(false, false)).toBe("reconsider");
  });
  it("adds local days", () =>
    expect(addDays("2026-08-01", 1)).toBe("2026-08-02"));
});
