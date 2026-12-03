import { describe, expect, it } from 'vitest'
import {
  CARE_XP,
  MAX_OFFLINE_DECAY_MS,
  NEED_DECAY,
  SLEEP_DURATION_MS,
  SLEEP_RECOVERY_ENERGY,
} from './balance.config'
import { advanceGameTime } from './timeTick'
import { baseState } from './__tests__/helpers'

const NOW = 1_700_000_000_000

describe('advanceGameTime', () => {
  it('ignores clock rollback', () => {
    const state = baseState({ lastTickAt: NOW }, { hunger: 50, energy: 50, mood: 50 })
    expect(advanceGameTime(state, NOW - 5_000)).toBe(state)
  })

  it('decays needs on independent intervals', () => {
    const state = baseState(
      {
        lastTickAt: NOW,
        needRemainderMs: { hunger: 0, energy: 0, mood: 0 },
      },
      { hunger: 50, energy: 50, mood: 50 },
    )
    // 60 minutes awake
    const next = advanceGameTime(state, NOW + 60 * 60 * 1000)
    expect(next.pet.hunger).toBe(50 - Math.floor(60 / 10) * NEED_DECAY.hunger.amount)
    expect(next.pet.energy).toBe(50 - Math.floor(60 / 15) * NEED_DECAY.energy.amount)
    expect(next.pet.mood).toBe(50 - Math.floor(60 / 20) * NEED_DECAY.mood.amount)
    expect(next.lastTickAt).toBe(NOW + 60 * 60 * 1000)
  })

  it('keeps per-need remainders under their intervals', () => {
    const state = baseState({
      lastTickAt: NOW,
      needRemainderMs: { hunger: 0, energy: 0, mood: 0 },
    })
    const elapsed = NEED_DECAY.hunger.intervalMs + 12_000
    const next = advanceGameTime(state, NOW + elapsed)
    expect(next.needRemainderMs.hunger).toBe(12_000)
  })

  it('does not decay while sleeping and recovers energy + XP once on wake', () => {
    const state = baseState(
      {
        lastTickAt: NOW,
        sleepEndsAt: NOW + SLEEP_DURATION_MS,
        xp: 0,
      },
      { hunger: 70, energy: 30, mood: 60 },
    )
    const stillAsleep = advanceGameTime(state, NOW + 60_000)
    expect(stillAsleep.pet).toEqual(state.pet)
    expect(stillAsleep.sleepEndsAt).toBe(state.sleepEndsAt)
    expect(stillAsleep.xp).toBe(0)

    const afterWake = advanceGameTime(
      state,
      NOW + SLEEP_DURATION_MS + NEED_DECAY.hunger.intervalMs,
    )
    expect(afterWake.sleepEndsAt).toBeNull()
    expect(afterWake.xp).toBe(CARE_XP.sleep)
    // Energy recovered, then one hunger-interval of awake decay may also tick energy if elapsed.
    expect(afterWake.pet.energy).toBe(
      clampExpectedEnergy(30 + SLEEP_RECOVERY_ENERGY, NEED_DECAY.hunger.intervalMs),
    )
    expect(afterWake.pet.hunger).toBe(70 - NEED_DECAY.hunger.amount)
  })

  it('caps awake decay at offline max', () => {
    const state = baseState(
      {
        lastTickAt: NOW,
        needRemainderMs: { hunger: 0, energy: 0, mood: 0 },
      },
      { hunger: 100, energy: 100, mood: 100 },
    )
    const next = advanceGameTime(state, NOW + MAX_OFFLINE_DECAY_MS * 3)
    const capped = MAX_OFFLINE_DECAY_MS
    expect(next.pet.hunger).toBe(
      100 - Math.floor(capped / NEED_DECAY.hunger.intervalMs) * NEED_DECAY.hunger.amount,
    )
    expect(next.pet.energy).toBe(
      100 - Math.floor(capped / NEED_DECAY.energy.intervalMs) * NEED_DECAY.energy.amount,
    )
    expect(next.pet.mood).toBe(
      100 - Math.floor(capped / NEED_DECAY.mood.intervalMs) * NEED_DECAY.mood.amount,
    )
    // Never below 0, never wipe XP/level.
    expect(next.pet.hunger).toBeGreaterThanOrEqual(0)
    expect(next.level).toBe(state.level)
    expect(next.xp).toBe(state.xp)
  })

  it('does not double-grant sleep rewards after wake', () => {
    const state = baseState(
      {
        lastTickAt: NOW,
        sleepEndsAt: NOW + SLEEP_DURATION_MS,
        xp: 0,
      },
      { energy: 10 },
    )
    const woken = advanceGameTime(state, NOW + SLEEP_DURATION_MS)
    expect(woken.pet.energy).toBe(10 + SLEEP_RECOVERY_ENERGY)
    expect(woken.xp).toBe(CARE_XP.sleep)
    const later = advanceGameTime(woken, NOW + SLEEP_DURATION_MS + 30_000)
    expect(later.pet.energy).toBe(woken.pet.energy)
    expect(later.xp).toBe(woken.xp)
  })
})

function clampExpectedEnergy(afterSleep: number, awakeMs: number): number {
  const ticks = Math.floor(awakeMs / NEED_DECAY.energy.intervalMs)
  return Math.max(0, Math.min(100, afterSleep - ticks * NEED_DECAY.energy.amount))
}
