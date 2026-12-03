import { describe, expect, it } from 'vitest'
import { applyXp, xpLabel, xpProgress, xpToNextLevel } from './xp'
import { baseState } from './__tests__/helpers'

describe('xpToNextLevel', () => {
  it('grows with level and never drops below 50', () => {
    expect(xpToNextLevel(1)).toBe(100)
    expect(xpToNextLevel(5)).toBe(180)
    expect(xpToNextLevel(0)).toBe(80)
  })
})

describe('applyXp', () => {
  it('ignores non-positive grants', () => {
    const state = baseState({ level: 3, xp: 40 })
    expect(applyXp(state, 0).gained).toBe(0)
    expect(applyXp(state, -5).state).toEqual(state)
  })

  it('levels up when threshold is reached', () => {
    const state = baseState({ level: 1, xp: 90 })
    const result = applyXp(state, 15)
    expect(result.leveledUp).toBe(true)
    expect(result.levelsGained).toBe(1)
    expect(result.state.level).toBe(2)
    expect(result.state.xp).toBe(5)
  })

  it('caps a single grant at 5 levels', () => {
    const state = baseState({ level: 1, xp: 0 })
    const result = applyXp(state, 10_000)
    expect(result.levelsGained).toBe(5)
    expect(result.state.level).toBe(6)
    expect(result.state.xp).toBeGreaterThan(0)
  })
})

describe('xp progress helpers', () => {
  it('reports ratio and label', () => {
    const state = baseState({ level: 1, xp: 50 })
    expect(xpProgress(state)).toBe(0.5)
    expect(xpLabel(state)).toBe('50 / 100 XP')
  })
})
