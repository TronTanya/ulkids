import { describe, expect, it } from 'vitest'
import type { MapPlace } from '../../map/types'
import {
  DEMO_SCHOOL_TERMINAL_ID,
  demoAmountForPlace,
  demoPaymentTitle,
} from './demoOffers'

function place(
  overrides: Partial<MapPlace> & Pick<MapPlace, 'category' | 'terminalId'>,
): MapPlace {
  return {
    placeId: 'p1',
    title: 'Place',
    address: 'Addr',
    latitude: 62,
    longitude: 129,
    terminalStatus: 'available',
    provenance: 'demo',
    regionId: 'yakutsk',
    badgeId: null,
    outfitId: null,
    rewardPreview: '',
    qualifyingAction: 'Покупка сувенира',
    rewardRule: {
      kind: 'first_purchase',
      badgeId: 'b1',
      unlockItemIds: [],
    },
    ...overrides,
  }
}

describe('demoOffers', () => {
  it('uses school canteen amount for school terminal', () => {
    expect(
      demoAmountForPlace(
        place({ category: 'school', terminalId: DEMO_SCHOOL_TERMINAL_ID }),
      ),
    ).toBe(35_000)
  })

  it('maps category demo amounts and titles', () => {
    expect(
      demoAmountForPlace(place({ category: 'cinema', terminalId: 't' })),
    ).toBe(45_000)
    expect(demoAmountForPlace(place({ category: 'cafe', terminalId: 't' }))).toBe(
      25_000,
    )
    expect(
      demoAmountForPlace(place({ category: 'museum', terminalId: 't' })),
    ).toBe(15_000)
    expect(
      demoAmountForPlace(place({ category: 'entertainment', terminalId: 't' })),
    ).toBe(20_000)
    expect(
      demoAmountForPlace(place({ category: 'park', terminalId: 't' })),
    ).toBe(10_000)

    expect(
      demoPaymentTitle(
        place({
          category: 'shop',
          terminalId: 't',
          qualifyingAction: 'Билет',
        }),
      ),
    ).toBe('Билет')

    expect(
      demoPaymentTitle(
        place({
          category: 'museum',
          terminalId: 't',
          rewardRule: { kind: 'verified_visit', badgeId: 'b' },
        }),
      ),
    ).toBe('Оплата улыбкой')
  })
})
