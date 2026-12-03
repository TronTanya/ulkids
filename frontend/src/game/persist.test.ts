import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseState } from './__tests__/helpers'
import { bootstrapGameState, createDebouncedSaver } from './persist'
import { STORAGE_KEY, saveGameState } from './storage'

const memory = new Map<string, string>()

beforeEach(() => {
  memory.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value)
    },
    removeItem: (key: string) => {
      memory.delete(key)
    },
    clear: () => memory.clear(),
  })
})

afterEach(() => {
  vi.useRealTimers()
  memory.clear()
  vi.unstubAllGlobals()
})

describe('createDebouncedSaver', () => {
  it('flushes after debounce with fake timers', () => {
    vi.useFakeTimers()
    const saver = createDebouncedSaver(600)
    const state = baseState({ bonuses: 17 })
    saver.schedule(state)
    expect(memory.has(STORAGE_KEY)).toBe(false)
    vi.advanceTimersByTime(600)
    expect(memory.has(STORAGE_KEY)).toBe(true)
    expect(JSON.parse(memory.get(STORAGE_KEY)!).bonuses).toBe(17)
  })

  it('flush writes immediately and cancel drops pending', () => {
    vi.useFakeTimers()
    const saver = createDebouncedSaver(1_000)
    saver.schedule(baseState({ bonuses: 1 }))
    const flushed = saver.flush()
    expect(flushed.ok).toBe(true)
    expect(JSON.parse(memory.get(STORAGE_KEY)!).bonuses).toBe(1)

    saver.schedule(baseState({ bonuses: 99 }))
    saver.cancel()
    vi.advanceTimersByTime(2_000)
    expect(JSON.parse(memory.get(STORAGE_KEY)!).bonuses).toBe(1)
    expect(saver.getLastError()).toBeNull()
  })
})

describe('bootstrapGameState', () => {
  it('loads saved state and advances time', () => {
    const now = 1_700_000_000_000
    const saved = baseState({ bonuses: 21, lastTickAt: now }, { energy: 80 })
    expect(saveGameState(saved).ok).toBe(true)
    const later = now + 60 * 60 * 1000
    const loaded = bootstrapGameState(later)
    expect(loaded.state.bonuses).toBe(21)
    expect(loaded.state.lastTickAt).toBe(later)
  })
})
