import { afterEach, describe, expect, it, vi } from 'vitest'
import { baseState } from '../../game/__tests__/helpers'
import { runGameCommand } from '../../game/engine'
import { TERMINAL_CATALOG } from '../../map/catalog'
import { MockPaymentProvider } from './MockPaymentProvider'
import { createMemoryPaymentRepository } from './PaymentRepository'
import { PaymentService, setPaymentServiceForTests } from './PaymentService'
import { firstPurchaseEventId } from './RewardPolicy'

afterEach(() => {
  setPaymentServiceForTests(null)
  vi.unstubAllEnvs()
})

function wireService() {
  const repository = createMemoryPaymentRepository()
  const service = new PaymentService({
    repository,
    provider: new MockPaymentProvider({ delayMs: 0 }),
  })
  setPaymentServiceForTests(service)
  return service
}

describe('payment integration Home + Map', () => {
  it('approves home payment once and writes unified history', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    wireService()
    const state = baseState({ bonuses: 10 }, { energy: 40 })
    const first = runGameCommand(
      state,
      { type: 'HOME_PAYMENT', outcome: 'approved', transactionId: 'home-tx-1' },
      1_700_000_000_000,
    )
    expect(first.ok).toBe(true)
    expect(first.state.purchaseHistory.some((p) => p.id === 'home-tx-1')).toBe(
      true,
    )
    expect(first.state.bonuses).toBeGreaterThan(10)

    const again = runGameCommand(
      first.state,
      { type: 'HOME_PAYMENT', outcome: 'approved', transactionId: 'home-tx-1' },
      1_700_000_000_100,
    )
    expect(again.state.bonuses).toBe(first.state.bonuses)
    expect(
      again.state.purchaseHistory.filter((p) => p.id === 'home-tx-1'),
    ).toHaveLength(1)
  })

  it('does not grant rewards for declined or failed payments', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    wireService()
    const state = baseState({ bonuses: 10 }, { energy: 40 })
    const declined = runGameCommand(
      state,
      { type: 'HOME_PAYMENT', outcome: 'declined', transactionId: 'home-tx-d' },
      1_700_000_000_000,
    )
    expect(declined.ok).toBe(false)
    expect(declined.state.bonuses).toBe(10)
    expect(declined.state.purchaseHistory).toHaveLength(0)

    const failed = runGameCommand(
      state,
      {
        type: 'HOME_PAYMENT_MODE',
        mode: 'network_error',
        transactionId: 'home-tx-f',
      },
      1_700_000_000_000,
    )
    expect(failed.ok).toBe(false)
    expect(failed.failed).toBe(true)
    expect(failed.state.bonuses).toBe(10)
  })

  it('grants first-location unlock only once across two map purchases', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    const service = wireService()
    const place = TERMINAL_CATALOG.find((p) => p.terminalId === 'term-school-1')
    expect(place).toBeTruthy()
    if (!place) return

    let state = baseState({
      bonuses: 0,
      unlockedBadgeIds: [],
      unlockedOutfitIds: [],
      rewardEventIds: [],
    })

    const a = runGameCommand(
      state,
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'map-tx-1',
      },
      1_700_000_000_000,
    )
    expect(a.ok).toBe(true)
    state = a.state
    expect(state.rewardEventIds).toContain(firstPurchaseEventId(place.terminalId))
    const badgesAfterFirst = state.unlockedBadgeIds.length

    const b = runGameCommand(
      state,
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'map-tx-2',
      },
      1_700_000_001_000,
    )
    expect(b.ok).toBe(true)
    expect(b.state.unlockedBadgeIds).toHaveLength(badgesAfterFirst)
    expect(
      b.state.rewardEventIds.filter(
        (id) => id === firstPurchaseEventId(place.terminalId),
      ),
    ).toHaveLength(1)

    // Both approved txs appear in the shared purchase history.
    expect(b.state.purchaseHistory.map((p) => p.id).sort()).toEqual(
      ['map-tx-1', 'map-tx-2'].sort(),
    )
    expect(service.getTransaction('map-tx-1')?.rewardApplied).toBe(true)
  })

  it('survives restart: pending tx remains in repository', () => {
    const repository = createMemoryPaymentRepository()
    const service = new PaymentService({
      repository,
      provider: new MockPaymentProvider(),
    })
    setPaymentServiceForTests(service)
    const tx = service.create({
      source: 'home',
      terminalId: 't',
      locationId: 'l',
      placeTitle: 'P',
      title: 'X',
      icon: '☺',
      amountKopecks: 100,
      transactionId: 'persist-me',
    })
    service.confirmAmount(tx.transactionId)
    service.markPending(tx.transactionId)

    // "Restart" — new service, same repository memory snapshot
    const snapshot = repository.list()
    const repo2 = createMemoryPaymentRepository(snapshot)
    const service2 = new PaymentService({ repository: repo2 })
    const restored = service2.getTransaction('persist-me')
    expect(restored?.status).toBe('PENDING')
    expect(restored?.amountConfirmed).toBe(true)
    expect(restored?.demo).toBe(true)
  })
})
