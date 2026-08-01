import { z } from 'zod'
import type { PlannerState } from '../types'
import { localDate } from './dates'
export const STORAGE_KEY='stillday-planner-v2'
const defaults: PlannerState={version:2,tasks:[],recurring:[],exceptions:[],settings:{theme:'system',timeFormat:'12',dayStart:6,dayEnd:22,defaultMinutes:30,breakMinutes:10,onboarding:true,lastDate:localDate()}}
const schema=z.object({version:z.number(),tasks:z.array(z.object({id:z.string(),type:z.enum(['one-off','brain-dump']),title:z.string(),notes:z.string(),date:z.string().optional(),startTime:z.string().optional(),estimatedMinutes:z.number().positive(),priority:z.enum(['low','medium','high','critical']),urgent:z.boolean(),important:z.boolean(),preferredTime:z.enum(['early-morning','morning','afternoon','evening','any']),deadline:z.string().optional(),category:z.string().optional(),completed:z.boolean(),locked:z.boolean(),carriedFromDate:z.string().optional(),createdAt:z.string(),updatedAt:z.string()})),recurring:z.array(z.any()),exceptions:z.array(z.any()),settings:z.object({theme:z.enum(['light','dark','system']),timeFormat:z.enum(['12','24']),dayStart:z.number(),dayEnd:z.number(),defaultMinutes:z.number(),breakMinutes:z.number(),onboarding:z.boolean(),lastDate:z.string()})})
export function loadState(): PlannerState { try{const raw=localStorage.getItem(STORAGE_KEY); if(!raw)return defaults; const parsed=schema.safeParse(JSON.parse(raw)); return parsed.success?parsed.data as PlannerState:defaults}catch{return defaults} }
export function saveState(state:PlannerState){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true}catch{return false}}
export function validateImport(raw:string){const parsed=schema.safeParse(JSON.parse(raw));if(!parsed.success)throw new Error('This file is not a valid Stillday backup.');return parsed.data as PlannerState}
export const defaultState=()=>structuredClone(defaults)
