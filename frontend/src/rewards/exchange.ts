import { withBonuses, withPetEnergy } from '../game/stats'
import type { GameState } from '../game/types'
import { BONUS_OFFERS, type BonusOffer, type BonusOfferId } from './catalog'

export type ExchangePreview = {
  offer: BonusOffer
  canAfford: boolean
  bonusesShort: number
  energyGain: number
  blockedReason: string | null
  confirmHint: string
}

export type ExchangeResult =
  | { ok: true; state: GameState; message: string }
  | { ok: false; state: GameState; reason: string }

export function getBonusOffer(id: BonusOfferId): BonusOffer | undefined {
  return BONUS_OFFERS.find((o) => o.id === id)
}

export function previewExchange(
  state: GameState,
  offerId: BonusOfferId,
): ExchangePreview | null {
  const offer = getBonusOffer(offerId)
  if (!offer) return null

  const bonusesShort = Math.max(0, offer.priceBonuses - state.bonuses)
  const canAfford = bonusesShort === 0

  if (!offer.available) {
    return {
      offer,
      canAfford,
      bonusesShort,
      energyGain: 0,
      blockedReason: 'Скоро',
      confirmHint: 'Этот бонус ещё не настроен.',
    }
  }

  if (offer.kind === 'skin') {
    const owned = offer.unlockId
      ? state.ownedItemIds.includes(offer.unlockId) ||
        state.unlockedOutfitIds.includes(offer.unlockId)
      : false
    if (owned) {
      return {
        offer,
        canAfford,
        bonusesShort,
        energyGain: 0,
        blockedReason: 'Уже открыто',
        confirmHint: 'Скин уже есть в гардеробе.',
      }
    }
    if (!offer.unlockId) {
      return {
        offer,
        canAfford,
        bonusesShort,
        energyGain: 0,
        blockedReason: 'Скоро',
        confirmHint: 'Превью скина ещё не добавлено.',
      }
    }
  }

  if (offer.kind === 'place') {
    const owned = offer.unlockId
      ? state.unlockedPlaceIds.includes(offer.unlockId)
      : false
    if (owned) {
      return {
        offer,
        canAfford,
        bonusesShort,
        energyGain: 0,
        blockedReason: 'Уже открыто',
        confirmHint: 'Локация уже открыта.',
      }
    }
    if (!offer.unlockId) {
      return {
        offer,
        canAfford,
        bonusesShort,
        energyGain: 0,
        blockedReason: 'Скоро',
        confirmHint: 'Локация ещё не настроена.',
      }
    }
  }

  let energyGain = 0
  if (offer.kind === 'energy') {
    const amount = offer.energyAmount ?? 0
    energyGain = Math.min(amount, 100 - state.pet.energy)
    if (state.pet.energy >= 100) {
      return {
        offer,
        canAfford,
        bonusesShort,
        energyGain: 0,
        blockedReason: 'Энергия полная',
        confirmHint: 'Энергия уже 100 — обмен недоступен.',
      }
    }
  }

  if (!canAfford) {
    return {
      offer,
      canAfford: false,
      bonusesShort,
      energyGain,
      blockedReason: `Не хватает ${bonusesShort} бонусов`,
      confirmHint: `Нужно ${offer.priceBonuses} ⚡, сейчас ${state.bonuses} ⚡.`,
    }
  }

  const hint =
    offer.kind === 'energy'
      ? `Списать ${offer.priceBonuses} ⚡ и получить +${energyGain} энергии.`
      : `Списать ${offer.priceBonuses} ⚡ и открыть «${offer.title}».`

  return {
    offer,
    canAfford: true,
    bonusesShort: 0,
    energyGain,
    blockedReason: null,
    confirmHint: hint,
  }
}

/** Revalidate and apply debit + reward in one state update. */
export function confirmExchange(
  state: GameState,
  offerId: BonusOfferId,
): ExchangeResult {
  const preview = previewExchange(state, offerId)
  if (!preview) {
    return { ok: false, state, reason: 'Бонус не найден' }
  }
  if (preview.blockedReason) {
    return { ok: false, state, reason: preview.blockedReason }
  }
  if (!preview.canAfford) {
    return {
      ok: false,
      state,
      reason: `Не хватает ${preview.bonusesShort} бонусов`,
    }
  }

  const { offer, energyGain } = preview
  let next = withBonuses(state, state.bonuses - offer.priceBonuses)

  if (offer.kind === 'energy') {
    next = withPetEnergy(next, next.pet.energy + energyGain)
    return {
      ok: true,
      state: next,
      message: `Энергия +${energyGain}! Осталось ${next.bonuses} ⚡`,
    }
  }

  if (offer.kind === 'skin' && offer.unlockId) {
    next = {
      ...next,
      ownedItemIds: next.ownedItemIds.includes(offer.unlockId)
        ? next.ownedItemIds
        : [...next.ownedItemIds, offer.unlockId],
      unlockedOutfitIds: next.unlockedOutfitIds.includes(offer.unlockId)
        ? next.unlockedOutfitIds
        : [...next.unlockedOutfitIds, offer.unlockId],
    }
    return {
      ok: true,
      state: next,
      message: 'Скин открыт! Загляни в гардероб.',
    }
  }

  if (offer.kind === 'place' && offer.unlockId) {
    next = {
      ...next,
      unlockedPlaceIds: next.unlockedPlaceIds.includes(offer.unlockId)
        ? next.unlockedPlaceIds
        : [...next.unlockedPlaceIds, offer.unlockId],
    }
    return {
      ok: true,
      state: next,
      message: 'Новая локация открыта на карте!',
    }
  }

  // Should not charge if nothing to grant
  return { ok: false, state, reason: 'Скоро' }
}
