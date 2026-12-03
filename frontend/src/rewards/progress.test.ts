import { describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import { ACHIEVEMENT_CODE_ID } from '../game/ids'
import {
  listFeaturedAchievements,
  rewardsProgressSummary,
} from './progress'

const NOW = 1_700_000_000_000

describe('rewards progress', () => {
  it('tracks caring-owner from completedCareCount', () => {
    const state = createInitialState(NOW)
    state.completedCareCount = 2
    const caring = listFeaturedAchievements(state).find(
      (a) => a.id === 'caring-owner',
    )
    expect(caring?.status).toBe('progress')
    expect(caring?.current).toBe(2)

    state.completedCareCount = 3
    const done = listFeaturedAchievements(state).find(
      (a) => a.id === 'caring-owner',
    )
    expect(done?.status).toBe('done')
  })

  it('unlocks financial protection via achievement id', () => {
    const state = createInitialState(NOW)
    state.completedTaskIds = [ACHIEVEMENT_CODE_ID]
    const code = listFeaturedAchievements(state).find(
      (a) => a.id === ACHIEVEMENT_CODE_ID,
    )
    expect(code?.status).toBe('done')
    expect(code?.title).toBe('Финансовая защита')
  })

  it('summarizes unlocked ratio', () => {
    const state = createInitialState(NOW)
    const summary = rewardsProgressSummary(state)
    expect(summary.total).toBeGreaterThan(0)
    expect(summary.unlocked).toBe(0)
    expect(summary.label).toBe(`0 / ${summary.total}`)
  })
})
