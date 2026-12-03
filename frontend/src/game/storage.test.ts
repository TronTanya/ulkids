import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GAME_SCHEMA_VERSION } from './types'
import {
  STORAGE_KEY,
  __test__,
  loadGameState,
  saveGameState,
} from './storage'
import { createInitialState } from './initialState'
import { baseState } from './__tests__/helpers'

const { normalizeState } = __test__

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
  memory.clear()
  vi.unstubAllGlobals()
})

describe('storage migration', () => {
  it('round-trips bonuses under the new field name', () => {
    const now = 1_700_000_000_000
    const state = baseState({ bonuses: 33 })
    expect(saveGameState(state).ok).toBe(true)
    expect(loadGameState(now).state.bonuses).toBe(33)
  })

  it('recovers from backup when primary is corrupt', () => {
    const now = 1_700_000_000_000
    const good = baseState({ bonuses: 44, level: 4 })
    expect(saveGameState(good).ok).toBe(true)
    // Corrupt primary after a successful save (backup holds previous/good).
    localStorage.setItem('ulybka.game.v1', '{not-json')
    // Ensure backup has the good blob
    localStorage.setItem('ulybka.game.v1.bak', JSON.stringify(good))
    const loaded = loadGameState(now)
    expect(loaded.fromBackup).toBe(true)
    expect(loaded.state.bonuses).toBe(44)
  })

  it('migrates legacy playerEnergy + stars into bonuses', () => {
    const now = 1_700_000_000_000
    const legacy = {
      version: 1,
      level: 2,
      xp: 10,
      playerEnergy: 20,
      stars: 5,
      pet: { hunger: 50, energy: 50, mood: 50 },
      completedTaskIds: [],
      ownedItemIds: [],
      purchaseHistory: [{ id: 'seed', title: 'x', at: '2020-01-01T00:00:00.000Z' }],
      lastTickAt: now,
      awakeRemainderMs: 1234,
      sleepEndsAt: null,
    }
    const state = normalizeState(legacy, now)
    expect(state).not.toBeNull()
    if (!state) return
    expect(state.bonuses).toBe(25)
    expect(state.version).toBe(GAME_SCHEMA_VERSION)
    expect(state.purchaseHistory).toEqual([])
    expect(state.needRemainderMs.hunger).toBe(1234)
    expect(state.needRemainderMs.energy).toBe(1234)
    expect(state.needRemainderMs.mood).toBe(1234)
  })

  it('prefers bonuses over playerEnergy when both exist', () => {
    const now = 1_700_000_000_000
    const raw = {
      ...createInitialState(now),
      bonuses: 77,
      playerEnergy: 11,
    }
    const state = normalizeState(raw, now)
    expect(state?.bonuses).toBe(77)
  })

  it('never writes negative resources after load', () => {
    const now = 1_700_000_000_000
    const raw = {
      version: 3,
      level: 1,
      xp: -5,
      bonuses: -9,
      pet: { hunger: -1, energy: 200, mood: 50 },
      completedTaskIds: [],
      ownedItemIds: [],
      lastTickAt: now,
      sleepEndsAt: null,
    }
    const state = normalizeState(raw, now)
    expect(state).not.toBeNull()
    if (!state) return
    expect(state.bonuses).toBe(0)
    expect(state.xp).toBe(0)
    expect(state.pet.hunger).toBe(0)
    expect(state.pet.energy).toBe(100)
  })

  it('clears storage key helper', () => {
    expect(STORAGE_KEY).toBe('ulybka.game.v1')
  })
})
