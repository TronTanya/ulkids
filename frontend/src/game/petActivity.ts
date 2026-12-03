import type { RoomPoint } from './roomLayout'

export type PetActivityKind =
  | 'idle'
  | 'walking'
  | 'petting'
  | 'washing'
  | 'playing'
  | 'feeding'
  | 'cleaning'
  | 'heading_to_bed'
  | 'sleeping'

export type WalkReason = 'auto' | 'tap' | 'yarn' | 'bed' | 'play' | 'feed'

export type PlayPhase = 'aim' | 'chase' | 'reach' | 'roll'
export type FeedPhase = 'aim' | 'chase' | 'eat'
export type CleanPhase = 'tidy' | 'done'

export type PetActivity =
  | { kind: 'idle' }
  | { kind: 'walking'; target: RoomPoint; reason: WalkReason }
  | { kind: 'petting' }
  | { kind: 'washing'; progress: number }
  | { kind: 'playing'; phase: PlayPhase }
  | { kind: 'feeding'; phase: FeedPhase }
  | { kind: 'cleaning'; phase: CleanPhase; collected: number }
  | { kind: 'heading_to_bed'; target: RoomPoint }
  | { kind: 'sleeping' }

export const IDLE_ACTIVITY: PetActivity = { kind: 'idle' }

export function activityKind(activity: PetActivity): PetActivityKind {
  return activity.kind
}

/** True when autonomous wandering should be paused. */
export function shouldPauseAutoWalk(
  activity: PetActivity,
  options: { sleeping: boolean; sceneHidden: boolean },
): boolean {
  if (options.sleeping || options.sceneHidden) return true
  return activity.kind !== 'idle'
}
