import { parseDate } from './dates'
import type { DisplayTask, OccurrenceException, RecurringTask } from '../types'

export function occursOn(task: RecurringTask, date: string) {
  if (!task.active || date < task.recurrence.startDate || (task.recurrence.endDate && date > task.recurrence.endDate)) return false
  const d=parseDate(date), start=parseDate(task.recurrence.startDate), day=d.getDay()
  switch(task.recurrence.frequency) {
    case 'daily': return true
    case 'weekdays': return day>=1 && day<=5
    case 'weekly': return day===start.getDay()
    case 'selected-days': return task.recurrence.daysOfWeek?.includes(day) ?? false
    case 'monthly': return d.getDate()===(task.recurrence.dayOfMonth ?? start.getDate())
  }
}
export function resolveOccurrences(defs: RecurringTask[], exceptions: OccurrenceException[], date: string): DisplayTask[] {
  return defs.filter(t=>occursOn(t,date)).flatMap(task=>{
    const ex=exceptions.find(e=>e.recurringTaskId===task.id && e.date===date)
    if(ex?.skipped) return []
    return [{id:`${task.id}:${date}`,sourceId:task.id,origin:task.type,title:ex?.title??task.title,notes:task.notes,date,startTime:ex?.startTime??task.defaultStartTime,estimatedMinutes:task.estimatedMinutes,priority:task.priority,urgent:task.urgent,important:task.important,preferredTime:task.preferredTime,completed:ex?.completed??false,locked:ex?.locked??false}]
  })
}
