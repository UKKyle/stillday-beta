import type { PlannerState } from '.'
export type SyncStatus='private'|'connecting'|'syncing'|'saved'|'offline'|'pending'|'error'|'expired'
export interface SharedSession{plannerId:string;memberId:string;role:'owner'|'member';displayName:string;revision:number;lastSyncedAt?:string}
export interface SyncOperation{id:string;plannerId:string;baseRevision:number;state:PlannerState;createdAt:string;attempts:number}
export interface SyncMeta{session?:SharedSession;outbox:SyncOperation[];preJoinBackup?:PlannerState;lastError?:string}
