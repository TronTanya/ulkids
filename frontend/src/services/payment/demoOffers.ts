import type { MapPlace } from '../../map/types'

/** School canteen demo amount (kopecks) — mirrors Home offer. */
export const DEMO_SCHOOL_TERMINAL_ID = 'term-school-1'
export const DEMO_SCHOOL_AMOUNT_KOPECKS = 35_000

/** Demo amounts in kopecks — not real bank pricing. */
export function demoAmountForPlace(place: MapPlace): number {
  if (place.terminalId === DEMO_SCHOOL_TERMINAL_ID) {
    return DEMO_SCHOOL_AMOUNT_KOPECKS
  }
  switch (place.category) {
    case 'cinema':
      return 45_000
    case 'cafe':
    case 'shop':
      return 25_000
    case 'museum':
      return 15_000
    case 'entertainment':
      return 20_000
    default:
      return 10_000
  }
}

export function demoPaymentTitle(place: MapPlace): string {
  if (place.rewardRule.kind === 'first_purchase') {
    return place.qualifyingAction || 'Покупка'
  }
  return 'Оплата улыбкой'
}
