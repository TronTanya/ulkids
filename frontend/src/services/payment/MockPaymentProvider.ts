import type { PaymentProvider } from './PaymentProvider'
import type {
  DemoSettlementMode,
  PaymentProviderResult,
  PaymentTransaction,
} from './types'

export type MockPaymentProviderOptions = {
  /** Artificial delay before resolving (ms). */
  delayMs?: number
}

/**
 * Explicitly demonstrational provider.
 * Does not contact banks, does not capture biometrics or card data.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly id = 'mock-demo'
  readonly isDemo = true
  private readonly options: MockPaymentProviderOptions

  constructor(options: MockPaymentProviderOptions = {}) {
    this.options = options
  }

  async process(
    _tx: PaymentTransaction,
    mode: DemoSettlementMode,
  ): Promise<PaymentProviderResult> {
    const delay = Math.max(0, this.options.delayMs ?? 0)
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay))
    }

    switch (mode) {
      case 'approve':
        return { ok: true, status: 'APPROVED' }
      case 'decline':
        return {
          ok: false,
          status: 'DECLINED',
          reason: 'Оплата отклонена',
        }
      case 'cancel':
        return {
          ok: false,
          status: 'CANCELED',
          reason: 'Оплата отменена',
        }
      case 'network_error':
        return {
          ok: false,
          status: 'FAILED',
          reason: 'Ошибка сети',
        }
      case 'timeout':
        return {
          ok: false,
          status: 'FAILED',
          reason: 'Истекло время ожидания',
        }
      default: {
        const _exhaustive: never = mode
        return {
          ok: false,
          status: 'FAILED',
          reason: `Неизвестный демо-режим: ${String(_exhaustive)}`,
        }
      }
    }
  }
}
