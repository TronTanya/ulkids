import { describe, expect, it } from 'vitest'
import { MockPaymentProvider } from './MockPaymentProvider'
import { createMemoryPaymentRepository } from './PaymentRepository'
import { PaymentService } from './PaymentService'
import type { DemoSettlementMode, PaymentStatus } from './types'

const MODES: Array<{ mode: DemoSettlementMode; status: PaymentStatus }> = [
  { mode: 'approve', status: 'APPROVED' },
  { mode: 'decline', status: 'DECLINED' },
  { mode: 'cancel', status: 'CANCELED' },
  { mode: 'network_error', status: 'FAILED' },
  { mode: 'timeout', status: 'FAILED' },
]

describe('payment status matrix + repeat tx', () => {
  it('covers all demo settlement outcomes', () => {
    const service = new PaymentService({
      repository: createMemoryPaymentRepository(),
      provider: new MockPaymentProvider({ delayMs: 0 }),
    })

    for (const [i, row] of MODES.entries()) {
      const id = `matrix-${i}`
      service.create({
        source: 'home',
        terminalId: 't',
        locationId: 'l',
        placeTitle: 'P',
        title: 'X',
        icon: '☺',
        amountKopecks: 100,
        transactionId: id,
      })
      const settled = service.settleDemoSync(id, row.mode)
      expect(settled.transaction.status).toBe(row.status)
      expect(settled.transaction.demo).toBe(true)
    }
  })

  it('rejects reward claim for non-approved statuses', () => {
    const service = new PaymentService({
      repository: createMemoryPaymentRepository(),
      provider: new MockPaymentProvider({ delayMs: 0 }),
    })
    service.create({
      source: 'map',
      terminalId: 't',
      locationId: 'l',
      placeTitle: 'P',
      title: 'X',
      icon: '☺',
      amountKopecks: 100,
      transactionId: 'tx-declined',
    })
    service.settleDemoSync('tx-declined', 'decline')
    const claimed = service.claimRewards(
      {
        // minimal stub fields used by claimRewards early-return
        bonuses: 0,
        pet: { energy: 0, hunger: 0, mood: 0 },
        purchaseHistory: [],
        completedTaskIds: [],
        unlockedBadgeIds: [],
        unlockedOutfitIds: [],
        rewardEventIds: [],
      } as never,
      'tx-declined',
    )
    expect(claimed.reward.bonusesGranted).toBe(0)
    expect(claimed.transaction.status).toBe('DECLINED')
  })
})
