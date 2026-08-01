export type Priority = 'low' | 'medium' | 'high' | 'critical'
export type PreferredTime = 'early-morning' | 'morning' | 'afternoon' | 'evening' | 'any'
export type Eisenhower = 'do' | 'schedule' | 'delegate' | 'reconsider'
export type TaskKind = 'one-off' | 'brain-dump'
export type RecurrenceFrequency = 'daily' | 'weekdays' | 'weekly' | 'selected-days' | 'monthly'

export interface Task {
  id: string; type: TaskKind; title: string; notes: string; date?: string
  startTime?: string; estimatedMinutes: number; priority: Priority; urgent: boolean
  important: boolean; preferredTime: PreferredTime; deadline?: string; category?: string
  completed: boolean; locked: boolean; carriedFromDate?: string; createdAt: string; updatedAt: string
}
export interface RecurringTask {
  id: string; type: 'recurring' | 'daily-routine'; title: string; notes: string
  estimatedMinutes: number; priority: Priority; urgent: boolean; important: boolean
  preferredTime: PreferredTime; defaultStartTime?: string; active: boolean
  recurrence: { frequency: RecurrenceFrequency; daysOfWeek?: number[]; dayOfMonth?: number; startDate: string; endDate?: string }
  createdAt: string; updatedAt: string
}
export interface OccurrenceException { id: string; recurringTaskId: string; date: string; title?: string; notes?: string; startTime?: string; estimatedMinutes?: number; priority?: Priority; urgent?: boolean; important?: boolean; preferredTime?: PreferredTime; completed: boolean; skipped: boolean; locked: boolean }
export interface Settings { theme: 'light' | 'dark' | 'system'; timeFormat: '12' | '24'; dayStart: number; dayEnd: number; defaultMinutes: number; breakMinutes: number; onboarding: boolean; lastDate: string; notificationsEnabled: boolean; notificationPrompted: boolean }
export interface PlannerState { version: 3; tasks: Task[]; recurring: RecurringTask[]; exceptions: OccurrenceException[]; settings: Settings }
export interface FocusTimerState { taskId: string; remaining: number; running: boolean; updatedAt: number }
export interface DisplayTask { id: string; sourceId: string; origin: TaskKind | 'recurring' | 'daily-routine' | 'carried'; title: string; notes: string; date: string; startTime?: string; estimatedMinutes: number; priority: Priority; urgent: boolean; important: boolean; preferredTime: PreferredTime; completed: boolean; locked: boolean }
export interface PlanSuggestion { taskId: string; startTime: string; reason: string; selected: boolean; locked: boolean }
export const deriveEisenhower = (urgent: boolean, important: boolean): Eisenhower => urgent ? (important ? 'do' : 'delegate') : (important ? 'schedule' : 'reconsider')
