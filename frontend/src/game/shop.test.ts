import { describe, expect, it } from 'vitest'
import { TOY_COST_BONUSES } from './balance.config'
import { purchaseToy } from './shop'
import { ITEM_TOY_ID } from './ids'
import { baseState } from './__tests__/helpers'

describe('purchaseToy', () => {
  it('buys toy for configured bonus cost', () => {
    const state = baseState({ bonuses: TOY_COST_BONUSES })
    const result = purchaseToy(state)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bonuses).toBe(0)
    expect(result.state.ownedItemIds).toContain(ITEM_TOY_ID)
  })

  it('rejects insufficient bonuses', () => {
    const state = baseState({ bonuses: TOY_COST_BONUSES - 1 })
    const result = purchaseToy(state)
    expect(result.ok).toBe(false)
  })

  it('rejects duplicate purchase', () => {
    const state = baseState({
      bonuses: 100,
      ownedItemIds: [ITEM_TOY_ID],
    })
    expect(purchaseToy(state).ok).toBe(false)
  })
})
