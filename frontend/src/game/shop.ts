import { TOY_COST_BONUSES } from './balance.config'
import { ITEM_TOY_ID } from './ids'
import { withBonuses } from './stats'
import type { GameState } from './types'

export type ShopResult =
  | { ok: true; state: GameState; message: string }
  | { ok: false; state: GameState; reason: string }

export function ownsToy(state: GameState): boolean {
  return state.ownedItemIds.includes(ITEM_TOY_ID)
}

export function purchaseToy(state: GameState): ShopResult {
  if (ownsToy(state)) {
    return {
      ok: false,
      state,
      reason: 'Игрушка уже куплена',
    }
  }
  if (state.bonuses < TOY_COST_BONUSES) {
    return {
      ok: false,
      state,
      reason: `Недостаточно бонусов (нужно ${TOY_COST_BONUSES})`,
    }
  }

  return {
    ok: true,
    message: 'Игрушка куплена!',
    state: {
      ...withBonuses(state, state.bonuses - TOY_COST_BONUSES),
      ownedItemIds: [...state.ownedItemIds, ITEM_TOY_ID],
    },
  }
}
