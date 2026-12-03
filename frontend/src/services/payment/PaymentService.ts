import type { GameState } from '../../game/types'
import type { PaymentProvider } from './PaymentProvider'
import { MockPaymentProvider } from './MockPaymentProvider'
import {
  createLocalPaymentRepository,
  type PaymentRepository,
} from './PaymentRepository'
import {
  applyPaymentReward,
  previewPaymentReward,
  type ApplyPaymentRewardResult,
} from './RewardPolicy'
import type {
  CreatePaymentInput,
  DemoSettlementMode,
  PaymentStatus,
  PaymentTransaction,
} from './types'

const TERMINAL_STATUSES: PaymentStatus[] = [
  'APPROVED',
  'DECLINED',
  'CANCELED',
  'FAILED',
]

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function iso(now: number): string {
  return new Date(now).toISOString()
}

export type PaymentServiceOptions = {
  provider?: PaymentProvider
  repository?: PaymentRepository
}

export type SettleResult = {
  transaction: PaymentTransaction
  /** True when status is newly terminal (not a no-op replay). */
  changed: boolean
}

/**
 * Unified demo payment orchestration for Home + Map.
 */
export class PaymentService {
  private readonly provider: PaymentProvider
  private readonly repository: PaymentRepository
  /** In-flight guards against double taps / concurrent settles. */
  private readonly locks = new Set<string>()

  constructor(options: PaymentServiceOptions = {}) {
    this.provider = options.provider ?? new MockPaymentProvider()
    this.repository = options.repository ?? createLocalPaymentRepository()
  }

  listTransactions(): PaymentTransaction[] {
    return this.repository.list()
  }

  getTransaction(transactionId: string): PaymentTransaction | null {
    return this.repository.get(transactionId)
  }

  /** Create a CREATED demo payment (amount not yet confirmed). */
  create(input: CreatePaymentInput): PaymentTransaction {
    const now = input.now ?? Date.now()
    const transactionId = input.transactionId ?? newId(input.source)
    const existing = this.repository.get(transactionId)
    if (existing) return existing

    const tx: PaymentTransaction = {
      transactionId,
      terminalId: input.terminalId,
      locationId: input.locationId,
      placeTitle: input.placeTitle,
      title: input.title,
      icon: input.icon,
      amountKopecks: Math.max(0, Math.round(input.amountKopecks)),
      currency: input.currency ?? 'RUB',
      createdAt: iso(now),
      updatedAt: iso(now),
      status: 'CREATED',
      demo: true,
      source: input.source,
      amountConfirmed: false,
      rewardApplied: false,
      reward: null,
      failureReason: null,
    }
    this.repository.upsert(tx)
    return tx
  }

  /** Step 1 — user confirms the amount on the sheet. */
  confirmAmount(transactionId: string, now = Date.now()): PaymentTransaction {
    const tx = this.require(transactionId)
    if (tx.amountConfirmed && tx.status !== 'CREATED') return tx
    if (TERMINAL_STATUSES.includes(tx.status)) return tx

    const next: PaymentTransaction = {
      ...tx,
      amountConfirmed: true,
      updatedAt: iso(now),
    }
    this.repository.upsert(next)
    return next
  }

  /** Step 2 — mark PENDING before provider resolution. */
  markPending(transactionId: string, now = Date.now()): PaymentTransaction {
    const tx = this.require(transactionId)
    if (TERMINAL_STATUSES.includes(tx.status)) return tx
    if (!tx.amountConfirmed) {
      throw new Error('Сначала подтвердите сумму')
    }
    const next: PaymentTransaction = {
      ...tx,
      status: 'PENDING',
      updatedAt: iso(now),
      failureReason: null,
    }
    this.repository.upsert(next)
    return next
  }

  /**
   * Demo settlement via MockPaymentProvider.
   * Idempotent: terminal statuses are returned as-is.
   */
  async settleDemo(
    transactionId: string,
    mode: DemoSettlementMode,
    now = Date.now(),
  ): Promise<SettleResult> {
    if (this.locks.has(transactionId)) {
      const current = this.require(transactionId)
      return { transaction: current, changed: false }
    }

    this.locks.add(transactionId)
    try {
      let tx = this.require(transactionId)
      if (TERMINAL_STATUSES.includes(tx.status)) {
        return { transaction: tx, changed: false }
      }
      if (!tx.amountConfirmed) {
        tx = this.confirmAmount(transactionId, now)
      }
      if (tx.status !== 'PENDING') {
        tx = this.markPending(transactionId, now)
      }

      const providerResult = await this.provider.process(tx, mode)
      const settled = this.writeProviderResult(tx, providerResult, now)
      return { transaction: settled, changed: true }
    } finally {
      this.locks.delete(transactionId)
    }
  }

  /** Synchronous helper for UI buttons that already show pending. */
  settleDemoSync(
    transactionId: string,
    mode: DemoSettlementMode,
    now = Date.now(),
  ): SettleResult {
    if (this.locks.has(transactionId)) {
      return { transaction: this.require(transactionId), changed: false }
    }
    this.locks.add(transactionId)
    try {
      let tx = this.require(transactionId)
      if (TERMINAL_STATUSES.includes(tx.status)) {
        return { transaction: tx, changed: false }
      }
      if (!tx.amountConfirmed) tx = this.confirmAmount(transactionId, now)
      if (tx.status !== 'PENDING') tx = this.markPending(transactionId, now)

      // Sync path: MockProvider without delay
      let status: PaymentTransaction['status'] = 'FAILED'
      let failureReason: string | null = null
      switch (mode) {
        case 'approve':
          status = 'APPROVED'
          break
        case 'decline':
          status = 'DECLINED'
          failureReason = 'Оплата отклонена'
          break
        case 'cancel':
          status = 'CANCELED'
          failureReason = 'Оплата отменена'
          break
        case 'network_error':
          status = 'FAILED'
          failureReason = 'Ошибка сети'
          break
        case 'timeout':
          status = 'FAILED'
          failureReason = 'Истекло время ожидания'
          break
      }
      const settled: PaymentTransaction = {
        ...tx,
        status,
        failureReason,
        updatedAt: iso(now),
      }
      this.repository.upsert(settled)
      return { transaction: settled, changed: true }
    } finally {
      this.locks.delete(transactionId)
    }
  }

  previewReward(state: GameState, transactionId: string) {
    const tx = this.require(transactionId)
    return previewPaymentReward(state, tx)
  }

  /**
   * Apply GameState rewards for an APPROVED tx (idempotent).
   * Declined/canceled/failed never grant rewards.
   */
  claimRewards(
    state: GameState,
    transactionId: string,
    now = Date.now(),
  ): ApplyPaymentRewardResult & { transaction: PaymentTransaction } {
    const tx = this.require(transactionId)
    if (tx.status !== 'APPROVED') {
      return {
        state,
        transaction: tx,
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
        message:
          tx.failureReason ??
          'Награда доступна только после успешной оплаты',
      }
    }

    const applied = applyPaymentReward(state, tx, now)
    if (!applied.alreadyApplied && tx.status === 'APPROVED') {
      const marked: PaymentTransaction = {
        ...tx,
        rewardApplied: true,
        reward: applied.reward,
        updatedAt: iso(now),
      }
      this.repository.upsert(marked)
      return { ...applied, transaction: marked }
    }
    return { ...applied, transaction: tx }
  }

  private writeProviderResult(
    tx: PaymentTransaction,
    result: Awaited<ReturnType<PaymentProvider['process']>>,
    now: number,
  ): PaymentTransaction {
    const settled: PaymentTransaction = result.ok
      ? {
          ...tx,
          status: 'APPROVED',
          failureReason: null,
          updatedAt: iso(now),
        }
      : {
          ...tx,
          status: result.status,
          failureReason: result.reason,
          updatedAt: iso(now),
        }
    this.repository.upsert(settled)
    return settled
  }

  private require(transactionId: string): PaymentTransaction {
    const tx = this.repository.get(transactionId)
    if (!tx) throw new Error(`Транзакция не найдена: ${transactionId}`)
    return tx
  }
}

let shared: PaymentService | null = null

/** App-wide demo payment service (LocalStorage repository). */
export function getPaymentService(): PaymentService {
  if (!shared) shared = new PaymentService()
  return shared
}

/** Test helper — replace the singleton. */
export function setPaymentServiceForTests(service: PaymentService | null) {
  shared = service
}
