import { describe, expect, it } from 'vitest'
import { baseState } from '../game/__tests__/helpers'
import { runGameCommand } from '../game/engine'
import { MockPaymentProvider } from '../services/payment/MockPaymentProvider'
import { createMemoryPaymentRepository } from '../services/payment/PaymentRepository'
import {
  PaymentService,
  setPaymentServiceForTests,
} from '../services/payment/PaymentService'
import { getPlaceById } from './catalog'
import { applyPlacePurchase, applyVerifiedVisit } from './rewards'

const NOW = 1_700_000_100_000

describe('map reward + payment flow', () => {
  it('routes first purchase through PaymentService without double grant', () => {
    setPaymentServiceForTests(
      new PaymentService({
        repository: createMemoryPaymentRepository(),
        provider: new MockPaymentProvider({ delayMs: 0 }),
      }),
    )
    const place = getPlaceById('place-school-1')
    expect(place).toBeTruthy()
    if (!place) return

    const state = baseState({
      bonuses: 0,
      unlockedBadgeIds: [],
      rewardEventIds: [],
    })
    const first = runGameCommand(
      state,
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'map-flow-1',
      },
      NOW,
    )
    expect(first.ok).toBe(true)
    expect(first.state.unlockedBadgeIds.length).toBeGreaterThan(0)

    const second = runGameCommand(
      first.state,
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'map-flow-1',
      },
      NOW + 1,
    )
    expect(second.state.unlockedBadgeIds).toEqual(first.state.unlockedBadgeIds)

    setPaymentServiceForTests(null)
  })

  it('keeps demo visit rewards idempotent by event id', () => {
    const place = getPlaceById('place-museum-1')
    expect(place).toBeTruthy()
    if (!place) return
    const state = baseState()
    const eventId = `visit:${place.terminalId}:demo:v1`
    const first = applyVerifiedVisit(state, place, eventId)
    expect(first.ok).toBe(true)
    const second = applyVerifiedVisit(first.state, place, eventId)
    expect(second.ok).toBe(false)
  })

  it('does not reward declined demo payments', () => {
    const place = getPlaceById('place-cinema-1')
    expect(place).toBeTruthy()
    if (!place) return
    const result = applyPlacePurchase(
      baseState(),
      place,
      'declined',
      'evt-declined',
    )
    expect(result.ok).toBe(false)
  })
})
