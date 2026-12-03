import { describe, expect, it } from 'vitest'
import { DEFAULT_SPEECH } from './initialState'
import {
  NEED_THRESHOLD,
  SLEEP_SPEECH,
  getCareSpeech,
  lowestNeedHint,
  resolveDialogue,
} from './dialogue'

describe('dialogue', () => {
  it('returns care speech per action', () => {
    expect(getCareSpeech('feed')).toMatch(/вкусно/)
    expect(getCareSpeech('sleep')).toMatch(/Zzz/)
  })

  it('prefers the lowest need under threshold', () => {
    expect(
      lowestNeedHint({
        hunger: NEED_THRESHOLD,
        energy: NEED_THRESHOLD - 5,
        mood: NEED_THRESHOLD - 1,
      }),
    ).toMatch(/усталь|спим/i)

    expect(
      lowestNeedHint({ hunger: 40, energy: 40, mood: 40 }),
    ).toBeNull()
  })

  it('resolves priority sleep → brief → need → greeting', () => {
    expect(
      resolveDialogue({
        isSleeping: true,
        brief: 'ignored',
        pet: { hunger: 0, energy: 0, mood: 0 },
      }),
    ).toBe(SLEEP_SPEECH)

    expect(
      resolveDialogue({
        isSleeping: false,
        brief: 'Мяу!',
        pet: { hunger: 0, energy: 50, mood: 50 },
      }),
    ).toBe('Мяу!')

    expect(
      resolveDialogue({
        isSleeping: false,
        brief: null,
        pet: { hunger: 80, energy: 80, mood: 80 },
      }),
    ).toBe(DEFAULT_SPEECH)
  })
})
