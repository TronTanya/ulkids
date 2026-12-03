import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BONUS_TOP_UP, FREE_DAILY_PET_ENERGY } from './balance.config'
import {
  claimDailyFreePetEnergy,
  replenishPlayerEnergy,
} from './energyTopUp'
import { todayKey } from './task'
import { baseState } from './__tests__/helpers'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('replenishPlayerEnergy (demo bonuses)', () => {
  it('refuses free bonuses outside Demo Mode', () => {
    vi.stubEnv('VITE_DEMO_MODE', '')
    const state = baseState({ bonuses: 10 })
    const result = replenishPlayerEnergy(state)
    expect(result.gained).toBe(0)
    expect(result.state.bonuses).toBe(10)
    expect(result.message).toMatch(/Demo Mode/i)
  })

  it('grants demo bonuses only when Demo Mode is on', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    const state = baseState({ bonuses: 10 })
    const result = replenishPlayerEnergy(state)
    expect(result.state.bonuses).toBe(10 + DEMO_BONUS_TOP_UP)
    expect(result.gained).toBe(DEMO_BONUS_TOP_UP)
  })
})

describe('claimDailyFreePetEnergy', () => {
  const NOW = 1_700_000_000_000

  it('grants free pet energy once per day', () => {
    const state = baseState({ lastFreeEnergyDayKey: null }, { energy: 10 })
    const first = claimDailyFreePetEnergy(state, NOW)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.gained).toBe(FREE_DAILY_PET_ENERGY)
    expect(first.state.pet.energy).toBe(10 + FREE_DAILY_PET_ENERGY)
    expect(first.state.lastFreeEnergyDayKey).toBe(todayKey(NOW))

    const second = claimDailyFreePetEnergy(first.state, NOW + 60_000)
    expect(second.ok).toBe(false)
  })

  it('clamps to 100 and rejects when full', () => {
    const almost = claimDailyFreePetEnergy(
      baseState({ lastFreeEnergyDayKey: null }, { energy: 90 }),
      NOW,
    )
    expect(almost.ok).toBe(true)
    if (!almost.ok) return
    expect(almost.state.pet.energy).toBe(100)

    const full = claimDailyFreePetEnergy(
      baseState({ lastFreeEnergyDayKey: null }, { energy: 100 }),
      NOW,
    )
    expect(full.ok).toBe(false)
  })
})
