import { afterEach, describe, expect, it, vi } from 'vitest'
import { TOY_COST_BONUSES } from './balance.config'
import { runGameCommand } from './engine'
import { OUTFIT_SHINOBI, getPlaceById } from '../map/catalog'
import { IDLE_ACTIVITY } from './petActivity'
import { resolveMigOutfit, resolveMigVisual } from './migMascot'
import { MockPaymentProvider } from '../services/payment/MockPaymentProvider'
import { createMemoryPaymentRepository } from '../services/payment/PaymentRepository'
import {
  PaymentService,
  setPaymentServiceForTests,
} from '../services/payment/PaymentService'
import { answerQuizLesson } from '../education/engine'
import { getLessonById } from '../education/catalog'
import { TASK_SMS_ID } from './ids'
import { ITEM_TOY_ID } from './ids'
import { baseState } from './__tests__/helpers'

afterEach(() => {
  setPaymentServiceForTests(null)
  vi.unstubAllEnvs()
})

describe('integration flows', () => {
  it('education lesson → reward once', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    const lesson = getLessonById(TASK_SMS_ID)
    expect(lesson?.kind).toBe('quiz')
    if (!lesson || lesson.kind !== 'quiz') return

    const state = baseState({ bonuses: 10, completedTaskIds: [] })
    const first = answerQuizLesson(
      state,
      lesson.id,
      lesson.correctOptionId,
      1_700_000_000_000,
    )
    expect(first.correct).toBe(true)
    expect(first.rewardGranted).toBe(true)
    expect(first.state.bonuses).toBe(10 + lesson.reward.bonuses)
    expect(first.state.completedTaskIds).toContain('code-protected')

    const second = answerQuizLesson(
      first.state,
      lesson.id,
      lesson.correctOptionId,
      1_700_000_000_000,
    )
    expect(second.rewardGranted).toBe(false)
    expect(second.state.bonuses).toBe(first.state.bonuses)
  })

  it('payment → approved status → purchase history', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    setPaymentServiceForTests(
      new PaymentService({
        repository: createMemoryPaymentRepository(),
        provider: new MockPaymentProvider({ delayMs: 0 }),
      }),
    )
    const place = getPlaceById('place-school-1')
    expect(place).toBeTruthy()
    if (!place) return

    const result = runGameCommand(
      baseState({ bonuses: 0, purchaseHistory: [] }),
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'flow-pay-1',
      },
      1_700_000_000_000,
    )
    expect(result.ok).toBe(true)
    expect(result.state.purchaseHistory.some((p) => p.id === 'flow-pay-1')).toBe(
      true,
    )
  })

  it('reward → wardrobe unlock → Mig outfit resolve', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    setPaymentServiceForTests(
      new PaymentService({
        repository: createMemoryPaymentRepository(),
        provider: new MockPaymentProvider({ delayMs: 0 }),
      }),
    )
    const place = getPlaceById('place-kyo-1')
    expect(place).toBeTruthy()
    if (!place) return

    const result = runGameCommand(
      baseState({
        unlockedOutfitIds: [],
        equippedClothingId: null,
      }),
      {
        type: 'PLACE_PURCHASE',
        place,
        outcome: 'approved',
        transactionId: 'flow-wardrobe-1',
      },
      1_700_000_000_000,
    )
    expect(result.ok).toBe(true)
    expect(result.state.unlockedOutfitIds).toContain(OUTFIT_SHINOBI)

    const worn = runGameCommand(
      result.state,
      { type: 'WEAR_OUTFIT', itemId: OUTFIT_SHINOBI },
      1_700_000_000_100,
    )
    expect(worn.ok).toBe(true)
    expect(worn.state.equippedClothingId).toBe(OUTFIT_SHINOBI)

    const outfit = resolveMigOutfit(worn.state)
    expect(outfit).not.toBe('hoodie')
    const visual = resolveMigVisual({
      outfit,
      activity: IDLE_ACTIVITY,
    })
    expect(visual.outfit).toBe(outfit)
  })

  it('bonuses → purchase toy item', () => {
    const state = baseState({
      bonuses: TOY_COST_BONUSES,
      ownedItemIds: [],
    })
    const bought = runGameCommand(state, { type: 'BUY_TOY' }, 1_700_000_000_000)
    expect(bought.ok).toBe(true)
    expect(bought.state.ownedItemIds).toContain(ITEM_TOY_ID)
    expect(bought.state.bonuses).toBe(0)
  })
})

vi.mock('../education/catalog', () => import('../education/catalog.fixture'))
vi.mock('../education/daily', () => import('../education/daily.fixture'))
