import { describe, expect, it } from 'vitest'
import {
  IDLE_ACTIVITY,
  activityKind,
  shouldPauseAutoWalk,
  type PetActivity,
} from './petActivity'

describe('petActivity', () => {
  it('reports activity kind', () => {
    expect(activityKind(IDLE_ACTIVITY)).toBe('idle')
    expect(activityKind({ kind: 'sleeping' })).toBe('sleeping')
  })

  it('pauses auto-walk while sleeping or scene hidden', () => {
    expect(
      shouldPauseAutoWalk(IDLE_ACTIVITY, {
        sleeping: true,
        sceneHidden: false,
      }),
    ).toBe(true)
    expect(
      shouldPauseAutoWalk(IDLE_ACTIVITY, {
        sleeping: false,
        sceneHidden: true,
      }),
    ).toBe(true)
  })

  it('pauses auto-walk for non-idle activities', () => {
    const walking: PetActivity = {
      kind: 'walking',
      target: { x: 1, y: 1 },
      reason: 'auto',
    }
    expect(
      shouldPauseAutoWalk(walking, { sleeping: false, sceneHidden: false }),
    ).toBe(true)
    expect(
      shouldPauseAutoWalk(IDLE_ACTIVITY, {
        sleeping: false,
        sceneHidden: false,
      }),
    ).toBe(false)
  })
})
