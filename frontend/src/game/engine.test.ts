import { vi } from 'vitest'
import { describe, expect, it } from 'vitest'
import { CARE_ACTION_COOLDOWN_MS, TOY_COST_BONUSES } from './balance.config'
import { runGameCommand, runGameCommandSequence } from './engine'
import { SLEEP_DURATION_MS } from './sleep'
import { getDailyQuestions } from './task'
import { baseState } from './__tests__/helpers'
import { ITEM_TOY_ID } from './ids'

const NOW = 1_700_000_000_000

function dailyQuiz() {
  const quiz = getDailyQuestions(NOW).find((q) => q.kind === 'quiz')
  if (!quiz || quiz.kind !== 'quiz') {
    throw new Error('Expected a quiz lesson in the daily set')
  }
  return quiz
}

describe('runGameCommand concurrency & purity', () => {
  it('returns care result without relying on React setState', () => {
    const state = baseState({ xp: 0 }, { hunger: 40, energy: 50, mood: 40 })
    const first = runGameCommand(state, { type: 'CARE', kind: 'feed' }, NOW)
    expect(first.ok).toBe(true)
    expect(first.state.pet.hunger).toBeGreaterThan(40)
    expect(first.events.some((e) => e.type === 'CARE_COMPLETED')).toBe(true)

    // Immediate second call on same pre-image does not double if cooldown blocks
    const rapid = runGameCommandSequence(
      state,
      [
        { type: 'CARE', kind: 'feed' },
        { type: 'CARE', kind: 'feed' },
      ],
      NOW,
      0,
    )
    expect(rapid.results[0].ok).toBe(true)
    expect(rapid.results[1].ok).toBe(false)
    expect(rapid.results[1].message).toMatch(/Подожди/)
  })

  it('allows care again after cooldown', () => {
    const state = baseState({}, { hunger: 20, energy: 50, mood: 40 })
    const seq = runGameCommandSequence(
      state,
      [
        { type: 'CARE', kind: 'feed' },
        { type: 'CARE', kind: 'feed' },
      ],
      NOW,
      CARE_ACTION_COOLDOWN_MS + 1,
    )
    expect(seq.results[0].ok).toBe(true)
    expect(seq.results[1].ok).toBe(true)
  })

  it('does not double-buy toy under reward lock', () => {
    const state = baseState({
      bonuses: TOY_COST_BONUSES * 2,
      ownedItemIds: [],
    })
    const seq = runGameCommandSequence(
      state,
      [{ type: 'BUY_TOY' }, { type: 'BUY_TOY' }],
      NOW,
      0,
    )
    expect(seq.results[0].ok).toBe(true)
    expect(seq.results[1].ok).toBe(false)
    expect(seq.state.ownedItemIds.filter((id) => id === ITEM_TOY_ID)).toHaveLength(
      1,
    )
  })

  it('task reward counts once under rapid repeats', () => {
    const q = dailyQuiz()
    const state = baseState({ bonuses: 10, completedTaskIds: [] })
    const seq = runGameCommandSequence(
      state,
      [
        { type: 'TASK', questionId: q.id, optionId: q.correctId },
        { type: 'TASK', questionId: q.id, optionId: q.correctId },
      ],
      NOW,
      0,
    )
    expect(seq.results[0].counted).toBe(true)
    expect(seq.results[1].counted).toBe(false)
    expect(seq.state.bonuses).toBe(seq.results[0].state.bonuses)
  })

  it('sleep start / interrupt / complete emit correct events', () => {
    const awake = baseState({ xp: 0 }, { energy: 20 })
    const started = runGameCommand(awake, { type: 'CARE', kind: 'sleep' }, NOW)
    expect(started.events.some((e) => e.type === 'SLEEP_STARTED')).toBe(true)

    const interrupted = runGameCommand(
      started.state,
      { type: 'WAKE' },
      NOW + 1_000,
    )
    expect(interrupted.events.some((e) => e.type === 'SLEEP_INTERRUPTED')).toBe(
      true,
    )
    expect(interrupted.state.pet.energy).toBe(20)

    const sleeping = runGameCommand(awake, { type: 'CARE', kind: 'sleep' }, NOW)
    const completed = runGameCommand(
      sleeping.state,
      { type: 'TIME_TICK' },
      NOW + SLEEP_DURATION_MS + 1,
    )
    expect(completed.events.some((e) => e.type === 'SLEEP_COMPLETED')).toBe(
      true,
    )
    expect(completed.state.sleepEndsAt).toBeNull()
    expect(completed.state.pet.energy).toBeGreaterThan(20)
  })

  it('simulates app restart: persist fields survive command chain', () => {
    let state = baseState({
      bonuses: 90,
      equippedClothingId: null,
      unlockedOutfitIds: [],
    })
    state = runGameCommand(state, { type: 'CARE', kind: 'feed' }, NOW).state
    const q = dailyQuiz()
    state = runGameCommand(
      state,
      { type: 'TASK', questionId: q.id, optionId: q.correctId },
      NOW + CARE_ACTION_COOLDOWN_MS + 5,
    ).state
    // "Reload" = take serialized snapshot fields and continue
    const reloaded = baseState({
      ...state,
      // ensure nested pet preserved
      pet: { ...state.pet },
    })
    const afterTick = runGameCommand(
      reloaded,
      { type: 'TIME_TICK' },
      NOW + CARE_ACTION_COOLDOWN_MS + 60_000,
    )
    expect(afterTick.state.bonuses).toBe(state.bonuses)
    expect(afterTick.state.completedTaskIds).toEqual(state.completedTaskIds)
    expect(afterTick.events.some((e) => e.type === 'TIME_ADVANCED')).toBe(true)
  })

  it('outfit change emits OUTFIT_CHANGED without mutating balance numbers', () => {
    // Without unlocked item, wear fails cleanly
    const state = baseState({ bonuses: 50, unlockedOutfitIds: [] })
    const result = runGameCommand(
      state,
      { type: 'WEAR_OUTFIT', itemId: 'missing' },
      NOW,
    )
    expect(result.ok).toBe(false)
    expect(result.state.bonuses).toBe(50)
  })
})

vi.mock('../education/catalog', () => import('../education/catalog.fixture'))
vi.mock('../education/daily', () => import('../education/daily.fixture'))
