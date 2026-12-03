import type { CareActionKind } from './types'

/**
 * Domain events emitted by pure game transitions.
 * UI / persistence subscribe via the controller — they never mutate GameState.
 */
export type GameEvent =
  | { type: 'CARE_COMPLETED'; kind: Exclude<CareActionKind, 'sleep'>; xpGained: number }
  | { type: 'SLEEP_STARTED'; endsAt: number }
  | { type: 'SLEEP_COMPLETED'; energyGained: number; xpGained: number }
  | { type: 'SLEEP_INTERRUPTED' }
  | {
      type: 'TASK_COMPLETED'
      questionId: string
      correct: boolean
      counted: boolean
    }
  | {
      type: 'PURCHASE_CONFIRMED'
      source: 'home' | 'map' | 'shop'
      id: string
    }
  | {
      type: 'REWARD_GRANTED'
      source:
        | 'exchange'
        | 'free_energy'
        | 'demo_pay'
        | 'demo_bonus'
        | 'visit'
        | 'education'
        | 'family'
      label: string
    }
  | {
      type: 'OUTFIT_CHANGED'
      clothingId: string | null
      accessoryId: string | null
    }
  | {
      type: 'TIME_ADVANCED'
      from: number
      to: number
      sleepCompleted: boolean
    }
