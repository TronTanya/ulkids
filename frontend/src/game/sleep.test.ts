import { describe, expect, it } from 'vitest'
import { CARE_XP, SLEEP_DURATION_MS, SLEEP_RECOVERY_ENERGY } from './balance.config'
import {
  formatSleepRemaining,
  getSleepBlockReason,
  isPetSleeping,
  resolveSleepIfDue,
  sleepRemainingMs,
  startSleep,
} from './sleep'
import { wakePetIfSleeping } from './careActions'
import { baseState } from './__tests__/helpers'

const NOW = 1_700_000_000_000

describe('sleep', () => {
  it('blocks sleep at full energy', () => {
    const state = baseState({}, { energy: 100 })
    expect(getSleepBlockReason(state, NOW)).toMatch(/максимуме/)
  })

  it('reports remaining sleep time while sleeping', () => {
    const started = startSleep(baseState({}, { energy: 20 }), NOW)
    expect(isPetSleeping(started, NOW)).toBe(true)
    expect(getSleepBlockReason(started, NOW)).toMatch(/уже спит/)
    expect(sleepRemainingMs(started, NOW)).toBe(SLEEP_DURATION_MS)
    expect(formatSleepRemaining(65_000)).toBe('1:05')
    expect(sleepRemainingMs(baseState({ sleepEndsAt: null }), NOW)).toBe(0)
  })

  it('grants energy and XP only after full duration', () => {
    const started = startSleep(
      baseState({ xp: 0, lastTickAt: NOW }, { energy: 20 }),
      NOW,
    )
    expect(started.sleepEndsAt).toBe(NOW + SLEEP_DURATION_MS)
    expect(started.xp).toBe(0)

    const mid = resolveSleepIfDue(started, NOW + SLEEP_DURATION_MS - 1)
    expect(mid.pet.energy).toBe(20)
    expect(mid.xp).toBe(0)

    const done = resolveSleepIfDue(started, NOW + SLEEP_DURATION_MS)
    expect(done.pet.energy).toBe(20 + SLEEP_RECOVERY_ENERGY)
    expect(done.xp).toBe(CARE_XP.sleep)
    expect(done.sleepEndsAt).toBeNull()
  })

  it('interrupted sleep gives no full reward', () => {
    const started = startSleep(
      baseState({ xp: 0 }, { energy: 20 }),
      NOW,
    )
    const woken = wakePetIfSleeping(started, NOW + 60_000)
    expect(woken.pet.energy).toBe(20)
    expect(woken.xp).toBe(0)
    expect(woken.sleepEndsAt).toBeNull()
  })

  it('clamps recovery at 100', () => {
    const started = startSleep(
      baseState({ xp: 0 }, { energy: 90 }),
      NOW,
    )
    const done = resolveSleepIfDue(started, NOW + SLEEP_DURATION_MS)
    expect(done.pet.energy).toBe(100)
    expect(done.xp).toBe(CARE_XP.sleep)
  })
})
