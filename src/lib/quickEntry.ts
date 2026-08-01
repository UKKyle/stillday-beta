import { addDays, localDate } from './dates'
import type { RecurringTask, Task } from '../types'
export type QuickEntry={title:string;type:Task['type']|RecurringTask['type'];date?:string;recurrence?:RecurringTask['recurrence']}
export function parseQuickEntry(input:string,today=localDate()):QuickEntry{const value=input.trim();const tomorrow=/\s+tomorrow$/i;if(tomorrow.test(value))return{title:value.replace(tomorrow,'').trim(),type:'one-off',date:addDays(today,1)};const daily=/\s+every day$/i;if(daily.test(value))return{title:value.replace(daily,'').trim(),type:'daily-routine',date:today,recurrence:{frequency:'daily',startDate:today}};return{title:value,type:'brain-dump'}}
