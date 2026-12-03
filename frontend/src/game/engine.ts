/**
 * Pure game command runner.
 * All GameState transitions for the controller go through `runGameCommand`.
 * No React, no timers, no LocalStorage — only deterministic state + events.
 */
import { REWARD_ACTION_COOLDOWN_MS } from './balance.config'
import {
  applyCareAction,
  wakePetIfSleeping,
} from './careActions'
import {
  claimDailyFreePetEnergy,
  replenishPlayerEnergy,
} from './energyTopUp'
import type { GameEvent } from './events'
import { isPetSleeping } from './sleep'
import { purchaseToy } from './shop'
import { clampStat } from './stats'
import { submitScenarioEnding, submitTaskAnswer } from './task'
import { advanceGameTime } from './timeTick'
import type { CareActionKind, GameState } from './types'
import type { MapPlace } from '../map/types'
import type { PaymentOutcome } from '../map/rewards'
import {
  applyVerifiedVisit,
  toggleWardrobeItem,
  unequipOutfit,
} from '../map/rewards'
import { confirmExchange } from '../rewards/exchange'
import type { BonusOfferId } from '../rewards/catalog'
import {
  applyHomePayment,
  applyHomePaymentMode,
} from '../home/smilePayment'
import type { PurchaseRecord } from '../profile/purchases'
import {
  getPaymentService,
  type DemoSettlementMode,
} from '../services/payment'
import {
  demoAmountForPlace,
  demoPaymentTitle,
} from '../services/payment/demoOffers'

export type GameCommand =
  | { type: 'TIME_TICK' }
  | { type: 'CARE'; kind: CareActionKind }
  | { type: 'WAKE' }
  | { type: 'TAP' }
  | { type: 'TASK'; questionId: string; optionId: string }
  | {
      type: 'EDUCATION_SCENARIO'
      lessonId: string
      endingNodeId: string
    }
  | { type: 'BUY_TOY' }
  | { type: 'DEMO_BONUS_TOP_UP' }
  | { type: 'CLAIM_FREE_ENERGY' }
  | {
      type: 'PLACE_PURCHASE'
      place: MapPlace
      outcome: PaymentOutcome
      transactionId: string
    }
  | {
      type: 'HOME_PAYMENT'
      outcome: PaymentOutcome
      transactionId: string
    }
  | {
      type: 'HOME_PAYMENT_MODE'
      mode: DemoSettlementMode
      transactionId: string
    }
  | { type: 'APPLY_PAYMENT'; transactionId: string }
  | { type: 'VERIFIED_VISIT'; place: MapPlace; eventId: string }
  | { type: 'WEAR_OUTFIT'; itemId: string }
  | { type: 'CLEAR_OUTFIT'; itemId?: string | null }
  | { type: 'EXCHANGE'; offerId: BonusOfferId }
  | { type: 'FAMILY_REWARD'; eventId: string; bonuses: number; label: string }

export type GameCommandResult = {
  state: GameState
  events: GameEvent[]
  ok: boolean
  message: string
  /** Extra payloads used by existing UI contracts. */
  correct?: boolean
  counted?: boolean
  energyGranted?: number
  energyLabel?: string
  purchase?: PurchaseRecord
  declined?: boolean
  canceled?: boolean
  failed?: boolean
  xpGained?: number
  speech?: string
  canRetry?: boolean
}

export type EngineContext = {
  /** Epoch ms until which reward-like commands are locked (anti double-tap). */
  rewardLockUntil: number
}

export type EngineApplyResult = GameCommandResult & {
  rewardLockUntil: number
}

const REWARD_COMMANDS = new Set<GameCommand['type']>([
  'BUY_TOY',
  'CLAIM_FREE_ENERGY',
  'PLACE_PURCHASE',
  'HOME_PAYMENT',
  'HOME_PAYMENT_MODE',
  'APPLY_PAYMENT',
  'EXCHANGE',
])

function baseResult(
  state: GameState,
  partial: Partial<GameCommandResult> = {},
): GameCommandResult {
  return {
    state,
    events: [],
    ok: false,
    message: '',
    ...partial,
  }
}

function lockOrReject(
  state: GameState,
  ctx: EngineContext,
  now: number,
): EngineApplyResult | null {
  if (now < ctx.rewardLockUntil) {
    return {
      ...baseResult(state, {
        ok: false,
        message: 'Подожди чуть-чуть…',
      }),
      rewardLockUntil: ctx.rewardLockUntil,
    }
  }
  return null
}

/** Detect sleep completion across a time advance. */
function eventsForTimeAdvance(
  before: GameState,
  after: GameState,
  now: number,
): GameEvent[] {
  const events: GameEvent[] = []
  const sleepCompleted =
    before.sleepEndsAt !== null &&
    before.sleepEndsAt <= now &&
    after.sleepEndsAt === null

  events.push({
    type: 'TIME_ADVANCED',
    from: before.lastTickAt,
    to: after.lastTickAt,
    sleepCompleted,
  })

  if (sleepCompleted) {
    const energyGained = Math.max(0, after.pet.energy - before.pet.energy)
    const xpGained = Math.max(0, after.xp - before.xp)
    // Level-ups can consume XP; approximate via level bump + leftover.
    const levelXp =
      after.level > before.level
        ? Math.max(xpGained, after.level - before.level)
        : xpGained
    events.push({
      type: 'SLEEP_COMPLETED',
      energyGained,
      xpGained: levelXp,
    })
  }

  return events
}

/**
 * Apply one command to `state` at `now`.
 * Caller must pass already-loaded state; this always starts with `advanceGameTime`
 * except when the command itself is TIME_TICK (still advances once).
 */
export function runGameCommand(
  state: GameState,
  command: GameCommand,
  now: number,
  ctx: EngineContext = { rewardLockUntil: 0 },
): EngineApplyResult {
  if (REWARD_COMMANDS.has(command.type)) {
    const rejected = lockOrReject(state, ctx, now)
    if (rejected) return rejected
  }

  const nextLock = REWARD_COMMANDS.has(command.type)
    ? now + REWARD_ACTION_COOLDOWN_MS
    : ctx.rewardLockUntil

  const synced = advanceGameTime(state, now)
  const timeEvents =
    synced === state ? [] : eventsForTimeAdvance(state, synced, now)

  // If sleep completed during sync before the main command, keep those events.
  const withTime = (result: GameCommandResult): EngineApplyResult => ({
    ...result,
    events: [...timeEvents, ...result.events],
    rewardLockUntil: REWARD_COMMANDS.has(command.type)
      ? nextLock
      : ctx.rewardLockUntil,
  })

  switch (command.type) {
    case 'TIME_TICK': {
      return {
        state: synced,
        events: timeEvents.length
          ? timeEvents
          : eventsForTimeAdvance(state, synced, now),
        ok: true,
        message: '',
        rewardLockUntil: ctx.rewardLockUntil,
      }
    }

    case 'CARE': {
      const wasSleeping = isPetSleeping(synced, now)
      const result = applyCareAction(synced, command.kind, now)
      if (!result.ok) {
        return withTime(
          baseResult(result.state, { ok: false, message: result.reason }),
        )
      }
      const events: GameEvent[] = []
      if (command.kind === 'sleep') {
        events.push({
          type: 'SLEEP_STARTED',
          endsAt: result.state.sleepEndsAt ?? now,
        })
      } else {
        if (wasSleeping) events.push({ type: 'SLEEP_INTERRUPTED' })
        events.push({
          type: 'CARE_COMPLETED',
          kind: command.kind,
          xpGained: result.xpGained,
        })
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.speech,
          speech: result.speech,
          xpGained: result.xpGained,
          events,
        }),
      )
    }

    case 'WAKE': {
      if (!isPetSleeping(synced, now)) {
        return withTime(baseResult(synced, { ok: true, message: '' }))
      }
      const next = wakePetIfSleeping(synced, now)
      return withTime(
        baseResult(next, {
          ok: true,
          message: '',
          events: [{ type: 'SLEEP_INTERRUPTED' }],
        }),
      )
    }

    case 'TAP': {
      if (isPetSleeping(synced, now)) {
        return withTime(
          baseResult(synced, {
            ok: true,
            message: 'sleep-tap',
            speech: 'sleep',
          }),
        )
      }
      const cheered: GameState = {
        ...synced,
        pet: {
          ...synced.pet,
          mood: clampStat(synced.pet.mood + 2),
        },
      }
      return withTime(
        baseResult(cheered, {
          ok: true,
          message: 'tap',
          speech: 'tap',
        }),
      )
    }

    case 'EDUCATION_SCENARIO': {
      const result = submitScenarioEnding(
        synced,
        command.lessonId,
        command.endingNodeId,
        now,
      )
      const events: GameEvent[] = []
      if (result.counted) {
        events.push({
          type: 'TASK_COMPLETED',
          questionId: command.lessonId,
          correct: result.correct,
          counted: true,
        })
      }
      if (result.correct && result.counted) {
        events.push({
          type: 'REWARD_GRANTED',
          source: 'education',
          label: result.message,
        })
      }
      return withTime(
        baseResult(result.state, {
          ok: result.correct,
          message: result.message,
          correct: result.correct,
          counted: result.counted,
          canRetry: result.canRetry,
        }),
      )
    }

    case 'TASK': {
      const result = submitTaskAnswer(
        synced,
        command.questionId,
        command.optionId,
        now,
      )
      const events: GameEvent[] = []
      if (result.counted) {
        events.push({
          type: 'TASK_COMPLETED',
          questionId: command.questionId,
          correct: result.correct,
          counted: true,
        })
      }
      if (result.correct && result.counted) {
        events.push({
          type: 'REWARD_GRANTED',
          source: 'education',
          label: result.message,
        })
      }
      return withTime(
        baseResult(result.state, {
          ok: result.correct,
          message: result.message,
          correct: result.correct,
          canRetry: result.canRetry,
          counted: result.counted,
          events,
        }),
      )
    }

    case 'BUY_TOY': {
      const result = purchaseToy(synced)
      if (!result.ok) {
        return withTime(
          baseResult(synced, { ok: false, message: result.reason }),
        )
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          events: [
            {
              type: 'PURCHASE_CONFIRMED',
              source: 'shop',
              id: 'toy',
            },
          ],
        }),
      )
    }

    case 'DEMO_BONUS_TOP_UP': {
      const result = replenishPlayerEnergy(synced)
      const events: GameEvent[] =
        result.gained > 0
          ? [
              {
                type: 'REWARD_GRANTED',
                source: 'demo_bonus',
                label: result.message,
              },
            ]
          : []
      return withTime(
        baseResult(result.state, {
          ok: result.gained > 0,
          message: result.message,
          events,
        }),
      )
    }

    case 'CLAIM_FREE_ENERGY': {
      const result = claimDailyFreePetEnergy(synced, now)
      if (!result.ok) {
        return withTime(
          baseResult(synced, { ok: false, message: result.reason }),
        )
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          events: [
            {
              type: 'REWARD_GRANTED',
              source: 'free_energy',
              label: result.message,
            },
          ],
        }),
      )
    }

    case 'PLACE_PURCHASE': {
      const svc = getPaymentService()
      const place = command.place
      if (!svc.getTransaction(command.transactionId)) {
        svc.create({
          source: 'map',
          terminalId: place.terminalId,
          locationId: place.placeId,
          placeTitle: place.title,
          title: demoPaymentTitle(place),
          icon: '🛒',
          amountKopecks: demoAmountForPlace(place),
          transactionId: command.transactionId,
          now,
        })
      }
      const mode: DemoSettlementMode =
        command.outcome === 'approved'
          ? 'approve'
          : command.outcome === 'canceled'
            ? 'cancel'
            : 'decline'
      svc.confirmAmount(command.transactionId, now)
      svc.markPending(command.transactionId, now)
      const settled = svc.settleDemoSync(command.transactionId, mode, now)
      if (settled.transaction.status !== 'APPROVED') {
        return withTime(
          baseResult(synced, {
            ok: false,
            message:
              settled.transaction.failureReason ?? 'Оплата не прошла',
            declined: settled.transaction.status === 'DECLINED',
            canceled: settled.transaction.status === 'CANCELED',
            failed: settled.transaction.status === 'FAILED',
          }),
        )
      }
      const claimed = svc.claimRewards(synced, command.transactionId, now)
      const events: GameEvent[] = [
        {
          type: 'PURCHASE_CONFIRMED',
          source: 'map',
          id: command.transactionId,
        },
      ]
      if (
        claimed.reward.bonusesGranted > 0 ||
        claimed.reward.energyGranted > 0 ||
        claimed.reward.placeRewardGranted
      ) {
        events.push({
          type: 'REWARD_GRANTED',
          source: 'demo_pay',
          label: claimed.reward.label,
        })
      }
      return withTime(
        baseResult(claimed.state, {
          ok: true,
          message: claimed.message,
          energyGranted: claimed.reward.energyGranted,
          energyLabel: claimed.reward.label,
          purchase: claimed.purchase,
          events,
        }),
      )
    }

    case 'HOME_PAYMENT': {
      const result = applyHomePayment(
        synced,
        command.outcome,
        command.transactionId,
        now,
      )
      if (!result.ok) {
        return withTime(
          baseResult(result.state, {
            ok: false,
            message: result.reason,
            declined: result.declined,
            canceled: result.canceled,
            failed: result.failed,
          }),
        )
      }
      const events: GameEvent[] = [
        {
          type: 'PURCHASE_CONFIRMED',
          source: 'home',
          id: command.transactionId,
        },
      ]
      if (
        result.energyGranted > 0 ||
        result.energyLabel.includes('бонус')
      ) {
        events.push({
          type: 'REWARD_GRANTED',
          source: 'demo_pay',
          label: result.energyLabel,
        })
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          energyGranted: result.energyGranted,
          energyLabel: result.energyLabel,
          purchase: result.purchase,
          events,
        }),
      )
    }

    case 'HOME_PAYMENT_MODE': {
      const result = applyHomePaymentMode(
        synced,
        command.mode,
        command.transactionId,
        now,
      )
      if (!result.ok) {
        return withTime(
          baseResult(result.state, {
            ok: false,
            message: result.reason,
            declined: result.declined,
            canceled: result.canceled,
            failed: result.failed,
          }),
        )
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          energyGranted: result.energyGranted,
          energyLabel: result.energyLabel,
          purchase: result.purchase,
          events: [
            {
              type: 'PURCHASE_CONFIRMED',
              source: 'home',
              id: command.transactionId,
            },
          ],
        }),
      )
    }

    case 'APPLY_PAYMENT': {
      const claimed = getPaymentService().claimRewards(
        synced,
        command.transactionId,
        now,
      )
      const tx = claimed.transaction
      if (tx.status !== 'APPROVED') {
        return withTime(
          baseResult(synced, {
            ok: false,
            message: claimed.message,
            failed: tx.status === 'FAILED',
            declined: tx.status === 'DECLINED',
            canceled: tx.status === 'CANCELED',
          }),
        )
      }
      const events: GameEvent[] = [
        {
          type: 'PURCHASE_CONFIRMED',
          source: tx.source,
          id: command.transactionId,
        },
      ]
      if (!claimed.alreadyApplied) {
        events.push({
          type: 'REWARD_GRANTED',
          source: 'demo_pay',
          label: claimed.reward.label,
        })
      }
      return withTime(
        baseResult(claimed.state, {
          ok: true,
          message: claimed.message,
          energyGranted: claimed.reward.energyGranted,
          energyLabel: claimed.reward.label,
          purchase: claimed.purchase,
          events,
        }),
      )
    }

    case 'VERIFIED_VISIT': {
      const result = applyVerifiedVisit(
        synced,
        command.place,
        command.eventId,
      )
      const events: GameEvent[] = result.ok
        ? [
            {
              type: 'REWARD_GRANTED',
              source: 'visit',
              label: result.message,
            },
          ]
        : []
      return withTime(
        baseResult(result.state, {
          ok: result.ok,
          message: result.ok ? result.message : result.reason,
          events,
        }),
      )
    }

    case 'WEAR_OUTFIT': {
      const result = toggleWardrobeItem(synced, command.itemId)
      if (!result.ok) {
        return withTime(
          baseResult(synced, { ok: false, message: result.reason }),
        )
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          events: [
            {
              type: 'OUTFIT_CHANGED',
              clothingId: result.state.equippedClothingId,
              accessoryId: result.state.equippedAccessoryId,
            },
          ],
        }),
      )
    }

    case 'CLEAR_OUTFIT': {
      const next = unequipOutfit(synced, command.itemId)
      return withTime(
        baseResult(next, {
          ok: true,
          message: '',
          events: [
            {
              type: 'OUTFIT_CHANGED',
              clothingId: next.equippedClothingId,
              accessoryId: next.equippedAccessoryId,
            },
          ],
        }),
      )
    }

    case 'EXCHANGE': {
      const result = confirmExchange(synced, command.offerId)
      if (!result.ok) {
        return withTime(
          baseResult(synced, { ok: false, message: result.reason }),
        )
      }
      return withTime(
        baseResult(result.state, {
          ok: true,
          message: result.message,
          events: [
            {
              type: 'REWARD_GRANTED',
              source: 'exchange',
              label: result.message,
            },
          ],
        }),
      )
    }

    case 'FAMILY_REWARD': {
      if (synced.rewardEventIds.includes(command.eventId)) {
        return withTime(baseResult(synced, { ok: false, message: 'Награда уже получена' }))
      }
      const bonuses = Math.max(0, Math.round(command.bonuses))
      const next: GameState = {
        ...synced,
        bonuses: synced.bonuses + bonuses,
        rewardEventIds: [...synced.rewardEventIds, command.eventId],
      }
      const message = `Семейный квест «${command.label}»: +${bonuses} бонусов`
      return withTime(
        baseResult(next, {
          ok: true,
          message,
          events: [{ type: 'REWARD_GRANTED', source: 'family', label: message }],
        }),
      )
    }

    default: {
      const _exhaustive: never = command
      return withTime(
        baseResult(synced, {
          ok: false,
          message: `Unknown command: ${String(_exhaustive)}`,
        }),
      )
    }
  }
}

/**
 * Apply many commands sequentially (tests / replay).
 * Shares reward lock across the chain.
 */
export function runGameCommandSequence(
  state: GameState,
  commands: GameCommand[],
  startNow: number,
  stepMs = 0,
): { state: GameState; results: EngineApplyResult[] } {
  let current = state
  let lock = 0
  const results: EngineApplyResult[] = []
  for (let i = 0; i < commands.length; i += 1) {
    const now = startNow + i * stepMs
    const result = runGameCommand(current, commands[i], now, {
      rewardLockUntil: lock,
    })
    current = result.state
    lock = result.rewardLockUntil
    results.push(result)
  }
  return { state: current, results }
}
