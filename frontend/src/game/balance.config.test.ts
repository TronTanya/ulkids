import { describe, expect, it } from 'vitest'
import {
  CARE_BALANCE,
  ENERGY_PACK_BONUS_COST,
  ENERGY_PACK_PET_ENERGY,
  INITIAL_BONUSES,
  INITIAL_PET,
  NEED_DECAY,
  SLEEP_DURATION_MS,
  SLEEP_RECOVERY_ENERGY,
  TASK_REWARD_BONUSES,
  TOY_COST_BONUSES,
} from './balance.config'

describe('balance.config contract', () => {
  it('matches the approved starting values', () => {
    expect(INITIAL_PET.energy).toBe(80)
    expect(INITIAL_PET.hunger).toBe(75)
    expect(INITIAL_PET.mood).toBe(65)
    expect(INITIAL_BONUSES).toBe(80)
  })

  it('matches the approved economy numbers', () => {
    expect(NEED_DECAY.energy.intervalMs).toBe(15 * 60 * 1000)
    expect(NEED_DECAY.hunger.intervalMs).toBe(10 * 60 * 1000)
    expect(NEED_DECAY.mood.intervalMs).toBe(20 * 60 * 1000)
    expect(SLEEP_DURATION_MS).toBe(15 * 60 * 1000)
    expect(SLEEP_RECOVERY_ENERGY).toBe(40)
    expect(CARE_BALANCE.feed.hunger).toBe(20)
    expect(CARE_BALANCE.wash.mood).toBe(10)
    expect(CARE_BALANCE.play.mood).toBe(20)
    expect(CARE_BALANCE.clean.mood).toBe(8)
    expect(TASK_REWARD_BONUSES).toBe(15)
    expect(TOY_COST_BONUSES).toBe(50)
    expect(ENERGY_PACK_BONUS_COST).toBe(40)
    expect(ENERGY_PACK_PET_ENERGY).toBe(50)
  })
})
