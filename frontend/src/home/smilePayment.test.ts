import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEMO_PAY_REWARD_BONUSES,
  DEMO_PAY_REWARD_ENERGY,
} from '../game/balance.config'
import { baseState } from '../game/__tests__/helpers'
import { MockPaymentProvider } from '../services/payment/MockPaymentProvider'
import { createMemoryPaymentRepository } from '../services/payment/PaymentRepository'
import {
  PaymentService,
  setPaymentServiceForTests,
} from '../services/payment/PaymentService'
import { applyHomePayment, previewHomeMealGain } from './smilePayment'

afterEach(() => {
  setPaymentServiceForTests(null)
  vi.unstubAllEnvs()
})

function wire() {
  setPaymentServiceForTests(
    new PaymentService({
      repository: createMemoryPaymentRepository(),
      provider: new MockPaymentProvider({ delayMs: 0 }),
    }),
  )
}

describe('smilePayment via PaymentService', () => {
  it('does not grant farmable bonuses outside Demo Mode', () => {
    vi.stubEnv('VITE_DEMO_MODE', '')
    wire()
    const state = baseState({ bonuses: 10 }, { energy: 50 })
    const preview = previewHomeMealGain(state)
    expect(preview.bonusesGain).toBe(0)
    expect(preview.energyGain).toBe(0)

    const result = applyHomePayment(state, 'approved', 'tx-normal-1')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bonuses).toBe(10)
    expect(result.state.pet.energy).toBe(50)
  })

  it('grants demo rewards when Demo Mode is enabled', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    wire()
    const state = baseState({ bonuses: 10 }, { energy: 50 })
    const preview = previewHomeMealGain(state)
    expect(preview.bonusesGain).toBe(DEMO_PAY_REWARD_BONUSES)
    expect(preview.energyGain).toBe(DEMO_PAY_REWARD_ENERGY)

    const result = applyHomePayment(state, 'approved', 'tx-demo-1')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bonuses).toBe(10 + DEMO_PAY_REWARD_BONUSES)
    expect(result.state.pet.energy).toBe(50 + DEMO_PAY_REWARD_ENERGY)

    const again = applyHomePayment(result.state, 'approved', 'tx-demo-1')
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.state.bonuses).toBe(result.state.bonuses)
  })

  it('maps declined and canceled outcomes without rewards', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    wire()
    const state = baseState({ bonuses: 5 }, { energy: 40 })
    const declined = applyHomePayment(state, 'declined', 'tx-decline-1')
    expect(declined.ok).toBe(false)
    if (declined.ok) return
    expect(declined.declined).toBe(true)
    expect(declined.state.bonuses).toBe(5)

    const canceled = applyHomePayment(state, 'canceled', 'tx-cancel-1')
    expect(canceled.ok).toBe(false)
    if (canceled.ok) return
    expect(canceled.canceled).toBe(true)
  })
})
