/**
 * Demo payment domain types for Ulybka Kids.
 * All current providers are explicitly demo — no live bank endpoints.
 */

export type PaymentStatus =
  | 'CREATED'
  | 'PENDING'
  | 'APPROVED'
  | 'DECLINED'
  | 'CANCELED'
  | 'FAILED'

export type PaymentCurrency = 'RUB'

export type PaymentSource = 'home' | 'map'

/** How a demo settlement was chosen in the Mock provider. */
export type DemoSettlementMode =
  | 'approve'
  | 'decline'
  | 'cancel'
  | 'network_error'
  | 'timeout'

export type PaymentRewardInfo = {
  bonusesGranted: number
  energyGranted: number
  label: string
  /** Stable id for first-purchase unlock (once per terminal). */
  placeRewardEventId: string | null
  placeRewardGranted: boolean
}

export type PaymentTransaction = {
  transactionId: string
  terminalId: string
  locationId: string
  placeTitle: string
  title: string
  icon: string
  amountKopecks: number
  currency: PaymentCurrency
  createdAt: string
  updatedAt: string
  status: PaymentStatus
  /** Always true in the current app build. */
  demo: true
  source: PaymentSource
  amountConfirmed: boolean
  /** True after GameState rewards were applied for this tx. */
  rewardApplied: boolean
  reward: PaymentRewardInfo | null
  failureReason: string | null
}

export type CreatePaymentInput = {
  source: PaymentSource
  terminalId: string
  locationId: string
  placeTitle: string
  title: string
  icon: string
  amountKopecks: number
  currency?: PaymentCurrency
  transactionId?: string
  now?: number
}

export type PaymentProviderResult =
  | { ok: true; status: 'APPROVED' }
  | {
      ok: false
      status: 'DECLINED' | 'CANCELED' | 'FAILED'
      reason: string
    }

export type BankPaymentProviderConfig = {
  /**
   * Reserved for a future official bank integration.
   * Do not invent endpoints — leave unset until a real API is provided.
   */
  baseUrl?: never
  merchantId?: never
  apiKey?: never
}
