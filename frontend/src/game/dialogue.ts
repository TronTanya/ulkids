import { DEFAULT_SPEECH } from './initialState'
import type { CareActionKind, PetState } from './types'

/** Need hint appears when a scale is at or below this value. */
export const NEED_THRESHOLD = 30

export const BRIEF_SPEECH_MS = 2800

export const SLEEP_SPEECH = 'Zzz… Я сплю. Не мешай 💤'

export const TAP_SPEECH_AWAKE = 'Мяу! Мне приятно 💚'
export const TAP_SPEECH_SLEEP = 'Мрр… ещё сплю…'

const NEED_HINTS: Array<{
  key: keyof PetState
  hint: string
}> = [
  { key: 'hunger', hint: 'Я проголодался… Покорми меня? 🍽️' },
  { key: 'energy', hint: 'Я устал… Давай поспим? 😴' },
  { key: 'mood', hint: 'Мне грустно… Поиграем? 💛' },
]

export function getCareSpeech(kind: CareActionKind): string {
  switch (kind) {
    case 'feed':
      return 'Мрр, как вкусно! Спасибо! 🍽️'
    case 'wash':
      return 'Чистый и довольный! ✨'
    case 'play':
      return 'Ура, клубок! Давай ещё! 🧶'
    case 'clean':
      return 'В комнате снова уютно! 🧹'
    case 'sleep':
      return 'Спокойной ночи… Zzz 💤'
  }
}

/** Lowest need at/under threshold; ties prefer hunger → energy → mood. */
export function lowestNeedHint(pet: PetState): string | null {
  const candidates = NEED_HINTS.map((entry, order) => ({
    value: pet[entry.key],
    order,
    hint: entry.hint,
  })).filter((entry) => entry.value <= NEED_THRESHOLD)

  if (candidates.length === 0) return null

  candidates.sort((a, b) => a.value - b.value || a.order - b.order)
  return candidates[0].hint
}

/**
 * Priority: sleep → brief action/tap → current need hint → greeting.
 */
export function resolveDialogue(options: {
  isSleeping: boolean
  brief: string | null
  pet: PetState
}): string {
  if (options.isSleeping) return SLEEP_SPEECH
  if (options.brief) return options.brief
  return lowestNeedHint(options.pet) ?? DEFAULT_SPEECH
}
