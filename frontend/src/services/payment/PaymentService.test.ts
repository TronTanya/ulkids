import { afterEach, describe, expect, it } from 'vitest'
import { MockPaymentProvider } from './MockPaymentProvider'
import {
  createMemoryPaymentRepository,
} from './PaymentRepository'
import { PaymentService, setPaymentServiceForTests } from './PaymentService'
import { firstPurchaseEventId } from './RewardPolicy'

afterEach(() => {
  setPaymentServiceForTests(null)
})

function makeService() {
  const repository = createMemoryPaymentRepository()
  const service = new PaymentService({
    repository,
    provider: new MockPaymentProvider({ delayMs: 0 }),
  })
  setPaymentServiceForTests(service)
  return { service, repository }
}

describe('PaymentService demo flow', () => {
  it('creates demo transactions with CREATED status', () => {
    const { service } = makeService()
    const tx = service.create({
      source: 'home',
      terminalId: 'term-school-1',
      locationId: 'place-1',
      placeTitle: 'Школа',
      title: 'Обед',
      icon: '🍱',
      amountKopecks: 35_000,
      transactionId: 'tx-1',
    })
    expect(tx.demo).toBe(true)
    expect(tx.status).toBe('CREATED')
    expect(tx.amountConfirmed).toBe(false)
  })

  it('is idempotent on create with the same transactionId', () => {
    const { service } = makeService()
    const a = service.create({
      source: 'map',
      terminalId: 't1',
      locationId: 'p1',
      placeTitle: 'A',
      title: 'Buy',
      icon: '🛒',
      amountKopecks: 1000,
      transactionId: 'same',
    })
    const b = service.create({
      source: 'map',
      terminalId: 't1',
      locationId: 'p1',
      placeTitle: 'A',
      title: 'Buy',
      icon: '🛒',
      amountKopecks: 9999,
      transactionId: 'same',
    })
    expect(b.amountKopecks).toBe(a.amountKopecks)
    expect(service.listTransactions()).toHaveLength(1)
  })

  it('requires amount confirmation before pending', () => {
    const { service } = makeService()
    service.create({
      source: 'home',
      terminalId: 't',
      locationId: 'l',
      placeTitle: 'P',
      title: 'X',
      icon: '☺',
      amountKopecks: 100,
      transactionId: 'tx-pending',
    })
    expect(() => service.markPending('tx-pending')).toThrow(/сумму/i)
    service.confirmAmount('tx-pending')
    expect(service.markPending('tx-pending').status).toBe('PENDING')
  })

  it('settles approve/decline/cancel/network/timeout', async () => {
    const { service } = makeService()
    const modes = [
      'approve',
      'decline',
      'cancel',
      'network_error',
      'timeout',
    ] as const
    for (const [i, mode] of modes.entries()) {
      const id = `tx-mode-${i}`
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
      service.confirmAmount(id)
      service.markPending(id)
      const settled = await service.settleDemo(id, mode)
      if (mode === 'approve') expect(settled.transaction.status).toBe('APPROVED')
      else if (mode === 'decline')
        expect(settled.transaction.status).toBe('DECLINED')
      else if (mode === 'cancel')
        expect(settled.transaction.status).toBe('CANCELED')
      else expect(settled.transaction.status).toBe('FAILED')
    }
  })

  it('does not re-settle a terminal transaction', () => {
    const { service } = makeService()
    service.create({
      source: 'home',
      terminalId: 't',
      locationId: 'l',
      placeTitle: 'P',
      title: 'X',
      icon: '☺',
      amountKopecks: 100,
      transactionId: 'tx-once',
    })
    const first = service.settleDemoSync('tx-once', 'approve')
    expect(first.changed).toBe(true)
    const second = service.settleDemoSync('tx-once', 'decline')
    expect(second.changed).toBe(false)
    expect(second.transaction.status).toBe('APPROVED')
  })

  it('exposes stable first-purchase event ids', () => {
    expect(firstPurchaseEventId('term-school-1')).toBe(
      'purchase:term-school-1:first',
    )
  })
})
