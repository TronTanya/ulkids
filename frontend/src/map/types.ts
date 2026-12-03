export type PlaceCategory =
  | 'school'
  | 'museum'
  | 'cinema'
  | 'park'
  | 'cafe'
  | 'shop'
  | 'entertainment'

/**
 * Geographic / catalog provenance.
 * `confirmed` — real place coordinates in Yakutsk (not a Sber partnership claim).
 * `demo` — gameplay-only point; never present as a live bank partner.
 */
export type PlaceProvenance = 'confirmed' | 'demo'

export type TerminalStatus = 'available' | 'unavailable' | 'maintenance'

export type RewardRule =
  | {
      kind: 'first_purchase'
      badgeId: string
      /** Wardrobe item IDs unlocked together (clothing and/or accessories). */
      unlockItemIds: string[]
      /** Celebration copy after first success, e.g. Kyo Shop look. */
      unlockTitle?: string
    }
  | {
      kind: 'verified_visit'
      badgeId: string
      unlockItemIds?: string[]
      unlockTitle?: string
    }
  | { kind: 'none' }

export type MapRegionId = 'yakutia' | 'yakutsk'

export type MapPlace = {
  placeId: string
  terminalId: string
  category: PlaceCategory
  title: string
  address: string
  /** MapGL order: longitude */
  longitude: number
  /** MapGL order: latitude */
  latitude: number
  terminalStatus: TerminalStatus
  /** Real venue vs demo gameplay point. */
  provenance: PlaceProvenance
  /** Region this POI belongs to (camera / filter). */
  regionId: MapRegionId
  badgeId: string | null
  outfitId: string | null
  rewardRule: RewardRule
  /** Optional deep link into 2GIS for directions */
  directionsUrl?: string
  rewardPreview: string
  qualifyingAction: string
}

export type MapFilterId = 'all' | PlaceCategory

export type UserFix = {
  longitude: number
  latitude: number
  accuracyM: number
  at: number
}

export type GeoErrorKind =
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'weak'
  | 'unsupported'

export type MapErrorKind =
  | 'missing_key'
  | 'no_webgl'
  | 'offline'
  | 'load_failed'
  | 'container'
