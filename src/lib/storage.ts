import { z } from "zod";
import type { FocusTimerState, PlannerState } from "../types";
import { localDate } from "./dates";
export const STORAGE_KEY = "stillday-planner-v2";
export const FOCUS_KEY = "stillday-focus";
const priority = z.enum(["low", "medium", "high", "critical"]),
  preferred = z.enum([
    "early-morning",
    "morning",
    "afternoon",
    "evening",
    "any",
  ]);
const recurringSchema = z.object({
  id: z.string(),
  type: z.enum(["recurring", "daily-routine"]),
  title: z.string().min(1),
  notes: z.string(),
  estimatedMinutes: z.number().positive().max(480),
  priority,
  urgent: z.boolean(),
  important: z.boolean(),
  preferredTime: preferred,
  defaultStartTime: z.string().optional(),
  active: z.boolean(),
  recurrence: z.object({
    frequency: z.enum([
      "daily",
      "weekdays",
      "weekly",
      "selected-days",
      "monthly",
    ]),
    daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
    dayOfMonth: z.number().int().min(1).max(31).optional(),
    startDate: z.string(),
    endDate: z.string().optional(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const exceptionSchema = z.object({
  id: z.string(),
  recurringTaskId: z.string(),
  date: z.string(),
  title: z.string().optional(),
  notes: z.string().optional(),
  startTime: z.string().optional(),
  estimatedMinutes: z.number().positive().max(480).optional(),
  priority: priority.optional(),
  urgent: z.boolean().optional(),
  important: z.boolean().optional(),
  preferredTime: preferred.optional(),
  completed: z.boolean(),
  skipped: z.boolean(),
  locked: z.boolean(),
});
const taskSchema = z.object({
  id: z.string(),
  type: z.enum(["one-off", "brain-dump"]),
  title: z.string().min(1),
  notes: z.string(),
  date: z.string().optional(),
  startTime: z.string().optional(),
  estimatedMinutes: z.number().positive().max(480),
  priority,
  urgent: z.boolean(),
  important: z.boolean(),
  preferredTime: preferred,
  deadline: z.string().optional(),
  category: z.string().optional(),
  completed: z.boolean(),
  locked: z.boolean(),
  carriedFromDate: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
const settingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]),
  timeFormat: z.enum(["12", "24"]),
  dayStart: z.number().min(0).max(22),
  dayEnd: z.number().min(1).max(24),
  defaultMinutes: z.number().positive(),
  breakMinutes: z.number().nonnegative(),
  onboarding: z.boolean(),
  lastDate: z.string(),
  notificationsEnabled: z.boolean().default(false),
  notificationPrompted: z.boolean().default(false),
});
const schema = z.object({
  version: z.literal(3),
  tasks: z.array(taskSchema),
  recurring: z.array(recurringSchema),
  exceptions: z.array(exceptionSchema),
  settings: settingsSchema,
});
const defaults: PlannerState = {
  version: 3,
  tasks: [],
  recurring: [],
  exceptions: [],
  settings: {
    theme: "system",
    timeFormat: "12",
    dayStart: 6,
    dayEnd: 22,
    defaultMinutes: 30,
    breakMinutes: 10,
    onboarding: true,
    lastDate: localDate(),
    notificationsEnabled: false,
    notificationPrompted: false,
  },
};

export function migrate(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (
    record.version === 2 &&
    record.settings &&
    typeof record.settings === "object"
  )
    return {
      ...record,
      version: 3,
      settings: {
        ...(record.settings as object),
        notificationsEnabled: false,
        notificationPrompted: false,
      },
    };
  return value;
}
export function loadState(): PlannerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaults);
    const parsed = schema.safeParse(migrate(JSON.parse(raw)));
    return parsed.success ? parsed.data : structuredClone(defaults);
  } catch {
    return structuredClone(defaults);
  }
}
export function saveState(state: PlannerState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
export function validateImport(raw: string) {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("This file does not contain valid JSON.");
  }
  const parsed = schema.safeParse(migrate(value));
  if (!parsed.success)
    throw new Error("This file is not a valid Stillday backup.");
  return parsed.data;
}
export const defaultState = () => structuredClone(defaults);
export function loadFocusState(): FocusTimerState | undefined {
  try {
    const raw = localStorage.getItem(FOCUS_KEY);
    if (!raw) return;
    const parsed = z
      .object({
        taskId: z.string(),
        remaining: z.number().nonnegative(),
        running: z.boolean(),
        updatedAt: z.number(),
      })
      .safeParse(JSON.parse(raw));
    if (!parsed.success) return;
    const elapsed = parsed.data.running
      ? Math.floor((Date.now() - parsed.data.updatedAt) / 1000)
      : 0;
    return {
      ...parsed.data,
      remaining: Math.max(0, parsed.data.remaining - elapsed),
      updatedAt: Date.now(),
    };
  } catch {
    return;
  }
}
export function saveFocusState(value: FocusTimerState) {
  try {
    localStorage.setItem(FOCUS_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function clearFocusState() {
  try {
    localStorage.removeItem(FOCUS_KEY);
  } catch {}
}
