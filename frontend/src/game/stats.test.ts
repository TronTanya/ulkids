import { describe, expect, it } from 'vitest'
import {
  carePercent,
  clampBonuses,
  clampStat,
  hasLowNeeds,
  petNeedsImproved,
  withBonuses,
  withPetEnergy,
} from './stats'
import { baseState } from './__tests__/helpers'

describe('stats clamps', () => {
  it('clamps pet needs to 0–100', () => {
    expect(clampStat(-5)).toBe(0)
    expect(clampStat(150)).toBe(100)
    expect(clampStat(Number.NaN)).toBe(0)
    expect(clampStat(Number.POSITIVE_INFINITY)).toBe(0)
  })

  it('clamps bonuses at zero floor', () => {
    expect(clampBonuses(-10)).toBe(0)
    expect(clampBonuses(12.6)).toBe(13)
  })

  it('detects low needs without wiping progress concept', () => {
    expect(hasLowNeeds({ hunger: 0, energy: 10, mood: 10 })).toBe(true)
    expect(hasLowNeeds({ hunger: 1, energy: 1, mood: 1 })).toBe(false)
  })

  it('updates pet energy and bonuses immutably', () => {
    const state = baseState({ bonuses: 10 }, { energy: 10 })
    expect(withPetEnergy(state, 42).pet.energy).toBe(42)
    expect(withBonuses(state, 42).bonuses).toBe(42)
    expect(state.bonuses).toBe(10)
  })

  it('detects pet improvement', () => {
    const before = { hunger: 10, energy: 10, mood: 10 }
    expect(petNeedsImproved(before, { ...before, mood: 12 })).toBe(true)
    expect(petNeedsImproved(before, before)).toBe(false)
  })

  it('averages care percent', () => {
    expect(carePercent({ hunger: 100, energy: 50, mood: 0 })).toBe(50)
  })
})
