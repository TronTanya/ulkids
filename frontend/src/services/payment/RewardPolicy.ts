/**
 * Reward policy is separate from payment settlement.
 * Declined / canceled / failed / pending transactions never earn rewards here.
 */
import {
  DEMO_PAY_REWARD_BONUSES,
  DEMO_PAY_REWARD_ENERGY,
} from '../../game/balance.config'
import { isDemoMode } from '../../game/demoMode'
import { withBonuses, withPetEnergy } from '../../game/stats'
import type { GameState, PurchaseHistoryEntry } from '../../game/types'
import { TERMINAL_CATALOG } from '../../map/catalog'
import { applyPlacePurchase } from '../../map/rewards'
import {
  formatPurchaseWhen,
  type PurchaseRecord,
} from '../../profile/purchases'
import type { PaymentRewardInfo, PaymentTransaction } from './types'

export type RewardPlan = {
  bonusesGain: number
  energyGain: number
  label: string
  placeRewardEventId: string
  purchase: PurchaseRecord
}

export function firstPurchaseEventId(terminalId: string): string {
  return `purchase:${terminalId}:first`
}

export function previewPaymentReward(
  state: GameState,
  _tx: PaymentTransaction,
): { bonusesGain: number; energyGain: number; label: string } {
  // Currency rewards only in Demo Mode (anti-farm); place unlocks handled on apply.
  if (!isDemoMode()) {
    return {
      bonusesGain: 0,
      energyGain: 0,
      label: 'Значок / наряд при первой успешной оплате',
    }
  }
  const energyGain = Math.min(DEMO_PAY_REWARD_ENERGY, 100 - state.pet.energy)
  const bonusesGain = DEMO_PAY_REWARD_BONUSES
  const parts = [`+${bonusesGain} бонусов`]
  if (energyGain > 0) parts.push(`+${energyGain} энергии`)
  return { bonusesGain, energyGain, label: parts.join(', ') }
}

/**
 * Build a reward plan for an APPROVED transaction.
 * Returns null if the tx is not eligible (wrong status / already applied).
 */
export function planPaymentReward(
  state: GameState,
  tx: PaymentTransaction,
  now = Date.now(),
): RewardPlan | null {
  if (tx.status !== 'APPROVED') return null
  if (tx.rewardApplied) return null

  const preview = previewPaymentReward(state, tx)
  const at = tx.createdAt
  const when = formatPurchaseWhen(at, now)
  const purchase: PurchaseRecord = {
    id: tx.transactionId,
    title: tx.title,
    icon: tx.icon,
    at,
    dateLabel: when.dateLabel,
    timeLabel: when.timeLabel,
    method: 'Оплата улыбкой',
    rewardLabel: preview.label,
    amountKopecks: tx.amountKopecks,
    currency: tx.currency,
    placeId: tx.locationId,
    terminalId: tx.terminalId,
    placeTitle: tx.placeTitle,
    energyGranted: preview.energyGain,
  }

  return {
    bonusesGain: preview.bonusesGain,
    energyGain: preview.energyGain,
    label: preview.label,
    placeRewardEventId: firstPurchaseEventId(tx.terminalId),
    purchase,
  }
}

export type ApplyPaymentRewardResult = {
  state: GameState
  reward: PaymentRewardInfo
  purchase: PurchaseHistoryEntry
  message: string
  alreadyApplied: boolean
}

/**
 * Apply rewards for an approved demo payment exactly once per transactionId.
 * First-location unlock uses a stable event id (once per terminal).
 */
export function applyPaymentReward(
  state: GameState,
  tx: PaymentTransaction,
  now = Date.now(),
): ApplyPaymentRewardResult {
  if (tx.rewardApplied) {
    const existing =
      state.purchaseHistory.find((p) => p.id === tx.transactionId) ?? null
    return {
      state,
      alreadyApplied: true,
      purchase: existing ?? {
        id: tx.transactionId,
        title: tx.title,
        icon: tx.icon,
        at: tx.createdAt,
        dateLabel: '',
        timeLabel: '',
        method: 'Оплата улыбкой',
        rewardLabel: tx.reward?.label ?? '',
        amountKopecks: tx.amountKopecks,
        currency: tx.currency,
        placeId: tx.locationId,
        terminalId: tx.terminalId,
        placeTitle: tx.placeTitle,
        energyGranted: tx.reward?.energyGranted ?? 0,
      },
      reward: tx.reward ?? {
        bonusesGranted: 0,
        energyGranted: 0,
        label: 'Уже учтено',
        placeRewardEventId: firstPurchaseEventId(tx.terminalId),
        placeRewardGranted: false,
      },
      message: 'Оплата уже учтена',
    }
  }

  if (tx.status !== 'APPROVED') {
    return {
      state,
      alreadyApplied: false,
      purchase: {
        id: tx.transactionId,
        title: tx.title,
        icon: tx.icon,
        at: tx.createdAt,
        dateLabel: '',
        timeLabel: '',
        method: 'Оплата улыбкой',
        rewardLabel: '',
        amountKopecks: tx.amountKopecks,
        currency: tx.currency,
        placeId: tx.locationId,
        terminalId: tx.terminalId,
        placeTitle: tx.placeTitle,
      },
      reward: {
        bonusesGranted: 0,
        energyGranted: 0,
        label: '',
        placeRewardEventId: null,
        placeRewardGranted: false,
      },
      message: 'Награда доступна только после успешной оплаты',
    }
  }

  // Idempotent history: same transactionId never duplicates rows.
  const history = state.purchaseHistory ?? []
  const existingRow = history.find((p) => p.id === tx.transactionId)
  if (existingRow) {
    return {
      state,
      alreadyApplied: true,
      purchase: existingRow,
      reward: {
        bonusesGranted: 0,
        energyGranted: existingRow.energyGranted ?? 0,
        label: existingRow.rewardLabel,
        placeRewardEventId: firstPurchaseEventId(tx.terminalId),
        placeRewardGranted: false,
      },
      message: 'Оплата уже учтена',
    }
  }

  const plan = planPaymentReward(state, tx, now)
  if (!plan) {
    return {
      state,
      alreadyApplied: false,
      purchase: {
        id: tx.transactionId,
        title: tx.title,
        icon: tx.icon,
        at: tx.createdAt,
        dateLabel: '',
        timeLabel: '',
        method: 'Оплата улыбкой',
        rewardLabel: '',
      },
      reward: {
        bonusesGranted: 0,
        energyGranted: 0,
        label: '',
        placeRewardEventId: null,
        placeRewardGranted: false,
      },
      message: 'Нет плана награды',
    }
  }

  const nextHistory = [plan.purchase, ...history].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  )

  let next: GameState = withPetEnergy(
    withBonuses(
      { ...state, purchaseHistory: nextHistory },
      state.bonuses + plan.bonusesGain,
    ),
    state.pet.energy + plan.energyGain,
  )

  const place = TERMINAL_CATALOG.find((p) => p.terminalId === tx.terminalId)
  let placeRewardGranted = false
  let placeMessage = ''
  if (place && place.rewardRule.kind === 'first_purchase') {
    const placeResult = applyPlacePurchase(
      next,
      place,
      'approved',
      plan.placeRewardEventId,
    )
    next = placeResult.state
    placeRewardGranted = placeResult.ok
    placeMessage = placeResult.ok ? placeResult.message : placeResult.reason
  }

  const extras = [plan.label]
  if (placeRewardGranted) extras.push(placeMessage)

  const reward: PaymentRewardInfo = {
    bonusesGranted: plan.bonusesGain,
    energyGranted: plan.energyGain,
    label: plan.label,
    placeRewardEventId: plan.placeRewardEventId,
    placeRewardGranted,
  }

  return {
    state: next,
    alreadyApplied: false,
    purchase: plan.purchase,
    reward,
    message: `Оплата прошла! ${extras.join(' · ')}`,
  }
}
