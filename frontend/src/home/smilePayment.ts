/**
 * Home smile-pay façade — delegates to the shared demo PaymentService.
 */
import type { GameState } from '../game/types'
import { TERMINAL_CATALOG } from '../map/catalog'
import type { PaymentOutcome } from '../map/rewards'
import type { MapPlace } from '../map/types'
import { formatRub, type PurchaseRecord } from '../profile/purchases'
import {
  getPaymentService,
  previewPaymentReward,
  type DemoSettlementMode,
} from '../services/payment'

/** Home smile-pay offer — school canteen at Школа № 26, 350 ₽. */
export const HOME_PAY_TERMINAL_ID = 'term-school-1'
export const HOME_PAY_AMOUNT_KOPECKS = 35_000
export const HOME_PAY_TITLE = 'Обед'
export const HOME_PAY_ICON = '🍱'
export const HOME_PAY_PLACE_TITLE = 'Школьная столовая'

export type HomePaymentPhase =
  | 'idle'
  | 'confirm'
  | 'pending'
  | 'approved'
  | 'declined'
  | 'canceled'
  | 'failed'

export type HomePaymentResult =
  | {
      ok: true
      state: GameState
      message: string
      energyGranted: number
      energyLabel: string
      purchase: PurchaseRecord
    }
  | {
      ok: false
      state: GameState
      reason: string
      declined?: boolean
      canceled?: boolean
      failed?: boolean
    }

export function getHomePayPlace(): MapPlace | undefined {
  return TERMINAL_CATALOG.find((p) => p.terminalId === HOME_PAY_TERMINAL_ID)
}

export function previewHomeMealGain(state: GameState): {
  bonusesGain: number
  energyGain: number
  label: string
} {
  const place = getHomePayPlace()
  return previewPaymentReward(state, {
    transactionId: 'preview-home',
    terminalId: HOME_PAY_TERMINAL_ID,
    locationId: place?.placeId ?? 'place-school-26',
    placeTitle: HOME_PAY_PLACE_TITLE,
    title: HOME_PAY_TITLE,
    icon: HOME_PAY_ICON,
    amountKopecks: HOME_PAY_AMOUNT_KOPECKS,
    currency: 'RUB',
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    status: 'CREATED',
    demo: true,
    source: 'home',
    amountConfirmed: false,
    rewardApplied: false,
    reward: null,
    failureReason: null,
  })
}

function outcomeToMode(outcome: PaymentOutcome): DemoSettlementMode {
  if (outcome === 'approved') return 'approve'
  if (outcome === 'canceled') return 'cancel'
  return 'decline'
}

/**
 * Ensure Home demo tx exists, settle via PaymentService, claim rewards if approved.
 */
export function applyHomePayment(
  state: GameState,
  outcome: PaymentOutcome,
  transactionId: string,
  now = Date.now(),
): HomePaymentResult {
  const place = getHomePayPlace()
  if (!place) {
    return {
      ok: false,
      state,
      reason: 'Точка столовой не найдена',
    }
  }

  const svc = getPaymentService()
  let tx = svc.getTransaction(transactionId)
  if (!tx) {
    tx = svc.create({
      source: 'home',
      terminalId: place.terminalId,
      locationId: place.placeId,
      placeTitle: HOME_PAY_PLACE_TITLE,
      title: HOME_PAY_TITLE,
      icon: HOME_PAY_ICON,
      amountKopecks: HOME_PAY_AMOUNT_KOPECKS,
      transactionId,
      now,
    })
  }

  svc.confirmAmount(transactionId, now)
  svc.markPending(transactionId, now)

  const settled = svc.settleDemoSync(
    transactionId,
    outcomeToMode(outcome),
    now,
  )
  const status = settled.transaction.status

  if (status === 'CANCELED') {
    return {
      ok: false,
      state,
      reason: settled.transaction.failureReason ?? 'Оплата отменена',
      canceled: true,
    }
  }
  if (status === 'DECLINED') {
    return {
      ok: false,
      state,
      reason: settled.transaction.failureReason ?? 'Оплата не прошла',
      declined: true,
    }
  }
  if (status === 'FAILED') {
    return {
      ok: false,
      state,
      reason: settled.transaction.failureReason ?? 'Ошибка оплаты',
      failed: true,
    }
  }
  if (status !== 'APPROVED') {
    return {
      ok: false,
      state,
      reason: 'Оплата ещё не завершена',
    }
  }

  const claimed = svc.claimRewards(state, transactionId, now)
  return {
    ok: true,
    state: claimed.state,
    message: claimed.message,
    energyGranted: claimed.reward.energyGranted,
    energyLabel: claimed.reward.label,
    purchase: claimed.purchase,
  }
}

/** Settle Home demo with extended modes (network / timeout). */
export function applyHomePaymentMode(
  state: GameState,
  mode: DemoSettlementMode,
  transactionId: string,
  now = Date.now(),
): HomePaymentResult {
  if (mode === 'approve') {
    return applyHomePayment(state, 'approved', transactionId, now)
  }
  if (mode === 'decline') {
    return applyHomePayment(state, 'declined', transactionId, now)
  }
  if (mode === 'cancel') {
    return applyHomePayment(state, 'canceled', transactionId, now)
  }
  // FAILED paths
  const place = getHomePayPlace()
  if (!place) {
    return { ok: false, state, reason: 'Точка столовой не найдена', failed: true }
  }
  const svc = getPaymentService()
  if (!svc.getTransaction(transactionId)) {
    svc.create({
      source: 'home',
      terminalId: place.terminalId,
      locationId: place.placeId,
      placeTitle: HOME_PAY_PLACE_TITLE,
      title: HOME_PAY_TITLE,
      icon: HOME_PAY_ICON,
      amountKopecks: HOME_PAY_AMOUNT_KOPECKS,
      transactionId,
      now,
    })
  }
  svc.confirmAmount(transactionId, now)
  svc.markPending(transactionId, now)
  const settled = svc.settleDemoSync(transactionId, mode, now)
  return {
    ok: false,
    state,
    reason: settled.transaction.failureReason ?? 'Ошибка оплаты',
    failed: true,
  }
}

export function homePayAmountLabel(): string {
  return formatRub(HOME_PAY_AMOUNT_KOPECKS)
}
