import { afterEach, describe, expect, it } from 'vitest'
import {
  ENERGY_PACK_BONUS_COST,
  ENERGY_PACK_PET_ENERGY,
} from '../game/balance.config'
import { baseState } from '../game/__tests__/helpers'
import { BONUS_OFFERS } from './catalog'
import { confirmExchange, previewExchange } from './exchange'

afterEach(() => {
  for (const offer of BONUS_OFFERS) {
    if (offer.id === 'bonus-skin' || offer.id === 'bonus-place') {
      offer.available = false
    }
  }
})

describe('bonus energy exchange', () => {
  it('blocks unavailable offers without charging', () => {
    const state = baseState({ bonuses: 500 })
    const preview = previewExchange(state, 'bonus-skin')
    expect(preview?.blockedReason).toBeTruthy()
    const result = confirmExchange(state, 'bonus-skin')
    expect(result.ok).toBe(false)
    expect(result.state.bonuses).toBe(500)
  })

  it('exchanges bonuses for pet energy up to 100', () => {
    const state = baseState({ bonuses: ENERGY_PACK_BONUS_COST + 20 }, {
      energy: 60,
    })
    const result = confirmExchange(state, 'bonus-energy')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bonuses).toBe(20)
    expect(result.state.pet.energy).toBe(
      Math.min(100, 60 + ENERGY_PACK_PET_ENERGY),
    )
  })

  it('charges full pack cost even for partial fill', () => {
    const state = baseState({ bonuses: 200 }, { energy: 80 })
    const result = confirmExchange(state, 'bonus-energy')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bonuses).toBe(200 - ENERGY_PACK_BONUS_COST)
    expect(result.state.pet.energy).toBe(100)
  })

  it('reports missing bonuses', () => {
    const state = baseState({ bonuses: 10 }, { energy: 10 })
    const result = confirmExchange(state, 'bonus-energy')
    expect(result.ok).toBe(false)
  })

  it('blocks energy exchange when energy is already full', () => {
    const state = baseState({ bonuses: 500 }, { energy: 100 })
    const preview = previewExchange(state, 'bonus-energy')
    expect(preview?.blockedReason).toMatch(/полная/i)
    expect(confirmExchange(state, 'bonus-energy').ok).toBe(false)
  })

  it('returns null preview for unknown offer', () => {
    expect(
      previewExchange(baseState(), 'missing-offer' as 'bonus-energy'),
    ).toBeNull()
    expect(
      confirmExchange(baseState(), 'missing-offer' as 'bonus-energy').ok,
    ).toBe(false)
  })

  it('unlocks skin and place when offers are temporarily available', () => {
    const skin = BONUS_OFFERS.find((o) => o.id === 'bonus-skin')!
    const place = BONUS_OFFERS.find((o) => o.id === 'bonus-place')!
    skin.available = true
    place.available = true

    const skinResult = confirmExchange(
      baseState({ bonuses: 500, ownedItemIds: [], unlockedOutfitIds: [] }),
      'bonus-skin',
    )
    expect(skinResult.ok).toBe(true)
    if (skinResult.ok) {
      expect(skinResult.state.unlockedOutfitIds).toContain(skin.unlockId)
    }

    const ownedSkin = confirmExchange(
      baseState({
        bonuses: 500,
        ownedItemIds: [skin.unlockId!],
        unlockedOutfitIds: [skin.unlockId!],
      }),
      'bonus-skin',
    )
    expect(ownedSkin.ok).toBe(false)

    const placeResult = confirmExchange(
      baseState({ bonuses: 500, unlockedPlaceIds: [] }),
      'bonus-place',
    )
    expect(placeResult.ok).toBe(true)
    if (placeResult.ok) {
      expect(placeResult.state.unlockedPlaceIds).toContain(place.unlockId)
    }

    const ownedPlace = confirmExchange(
      baseState({
        bonuses: 500,
        unlockedPlaceIds: [place.unlockId!],
      }),
      'bonus-place',
    )
    expect(ownedPlace.ok).toBe(false)
  })
})
