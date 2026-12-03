import { describe, expect, it } from 'vitest'
import { CARE_ACTION_COOLDOWN_MS, CARE_BALANCE, CARE_XP } from './balance.config'
import {
  applyCareAction,
  getCareBlockReason,
  isCareActionKind,
  wakePetIfSleeping,
} from './careActions'
import { resolveSleepIfDue } from './sleep'
import { baseState } from './__tests__/helpers'

const NOW = 1_700_000_000_000

describe('care gating', () => {
  it('blocks feed near full hunger', () => {
    const state = baseState({}, { hunger: 95, energy: 50 })
    expect(getCareBlockReason(state, 'feed', NOW)).toMatch(/сыт/)
  })

  it('blocks play when mood cannot improve', () => {
    const state = baseState({}, { mood: 100, energy: 50 })
    expect(getCareBlockReason(state, 'play', NOW)).toMatch(/весело/)
  })

  it('recognizes care kinds', () => {
    expect(isCareActionKind('feed')).toBe(true)
    expect(isCareActionKind('dance')).toBe(false)
  })

  it('blocks rapid repeated care actions', () => {
    const state = baseState({ lastCareActionAt: NOW }, { hunger: 40 })
    expect(
      getCareBlockReason(state, 'feed', NOW + CARE_ACTION_COOLDOWN_MS - 1),
    ).toMatch(/Подожди/)
  })
})

describe('applyCareAction', () => {
  it('feeds and awards XP only when hunger improves', () => {
    const state = baseState({ xp: 0, level: 3, completedCareCount: 0 }, {
      hunger: 40,
      energy: 40,
      mood: 40,
    })
    const result = applyCareAction(state, 'feed', NOW)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.pet.hunger).toBe(40 + CARE_BALANCE.feed.hunger)
    expect(result.state.pet.energy).toBe(40 + CARE_BALANCE.feed.energy)
    expect(result.state.xp).toBe(CARE_XP.feed)
    expect(result.xpGained).toBe(CARE_XP.feed)
    expect(result.state.completedCareCount).toBe(1)
  })

  it('does not grant XP when feed cannot improve hunger', () => {
    const state = baseState({ xp: 10 }, { hunger: 100, energy: 50 })
    const result = applyCareAction(state, 'feed', NOW)
    expect(result.ok).toBe(false)
    expect(state.xp).toBe(10)
  })

  it('starts sleep without XP; XP arrives after successful completion', () => {
    const state = baseState({ xp: 0, completedCareCount: 2 }, { energy: 40 })
    const started = applyCareAction(state, 'sleep', NOW)
    expect(started.ok).toBe(true)
    if (!started.ok) return
    expect(started.state.sleepEndsAt).toBeTruthy()
    expect(started.state.xp).toBe(0)
    expect(started.xpGained).toBe(0)
    expect(started.state.completedCareCount).toBe(2)

    const woken = resolveSleepIfDue(
      started.state,
      (started.state.sleepEndsAt ?? NOW) + 1,
    )
    expect(woken.xp).toBe(CARE_XP.sleep)
    expect(woken.pet.energy).toBeGreaterThan(40)
  })

  it('play restores mood without spending pet energy', () => {
    const state = baseState({}, { energy: 10, mood: 20 })
    const result = applyCareAction(state, 'play', NOW)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.pet.energy).toBe(10)
    expect(result.state.pet.mood).toBe(20 + CARE_BALANCE.play.mood)
  })

  it('waking early cancels sleep without energy or XP', () => {
    const sleeping = baseState(
      { sleepEndsAt: NOW + 60_000, lastTickAt: NOW, xp: 0 },
      { energy: 20 },
    )
    const woken = wakePetIfSleeping(sleeping, NOW + 5_000)
    expect(woken.sleepEndsAt).toBeNull()
    expect(woken.pet.energy).toBe(20)
    expect(woken.xp).toBe(0)
  })
})
