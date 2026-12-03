import { afterEach, describe, expect, it, vi } from 'vitest'
import { SLEEP_DURATION_MS, SLEEP_RECOVERY_ENERGY } from './balance.config'
import { runGameCommand } from './engine'
import { saveGameState, loadGameState } from './storage'
import { advanceGameTime } from './timeTick'
import { baseState } from './__tests__/helpers'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('system time + persist (sleep across “app close”)', () => {
  it('recovers energy after sleep duration even if clock jumps forward', () => {
    vi.useFakeTimers()
    const start = 1_700_000_000_000
    vi.setSystemTime(start)

    let state = baseState(
      { lastTickAt: start, xp: 0 },
      { energy: 25, hunger: 60, mood: 60 },
    )
    const slept = runGameCommand(state, { type: 'CARE', kind: 'sleep' }, start)
    expect(slept.state.sleepEndsAt).toBe(start + SLEEP_DURATION_MS)
    state = slept.state

    // Simulate closing the app: persist, then reopen later.
    const memory = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v)
      },
      removeItem: (k: string) => {
        memory.delete(k)
      },
      clear: () => memory.clear(),
    })
    expect(saveGameState(state).ok).toBe(true)

    const reopenAt = start + SLEEP_DURATION_MS + 5_000
    vi.setSystemTime(reopenAt)
    const loaded = loadGameState(reopenAt).state
    const advanced = advanceGameTime(loaded, reopenAt)

    expect(advanced.sleepEndsAt).toBeNull()
    expect(advanced.pet.energy).toBe(25 + SLEEP_RECOVERY_ENERGY)
    expect(advanced.lastTickAt).toBe(reopenAt)
  })

  it('ignores clock rollback after reload', () => {
    const now = 1_800_000_000_000
    const state = baseState(
      { lastTickAt: now },
      { hunger: 40, energy: 40, mood: 40 },
    )
    const rolled = advanceGameTime(state, now - 60_000)
    expect(rolled).toBe(state)
    expect(rolled.pet.hunger).toBe(40)
  })
})
