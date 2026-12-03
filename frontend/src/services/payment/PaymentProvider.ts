import type {
  BankPaymentProviderConfig,
  DemoSettlementMode,
  PaymentProviderResult,
  PaymentTransaction,
} from './types'

/**
 * Abstraction for payment processing.
 * Current app ships only {@link MockPaymentProvider}.
 * A future bank provider must implement this without collecting
 * face images, card numbers, or biometrics in the kids client.
 */
export interface PaymentProvider {
  readonly id: string
  readonly isDemo: boolean

  /**
   * Process a pending demo/real payment.
   * Mock uses `mode`; a future bank provider would ignore it and call the API.
   */
  process(
    tx: PaymentTransaction,
    mode: DemoSettlementMode,
  ): Promise<PaymentProviderResult>
}

/**
 * Placeholder contract for an official bank adapter.
 * Not implemented — no fabricated Sber/bank endpoints.
 */
export type FutureBankPaymentProviderFactory = (
  config: BankPaymentProviderConfig,
) => PaymentProvider
