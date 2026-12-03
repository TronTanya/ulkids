import type {
  MapPlace,
  PlaceCategory,
  PlaceProvenance,
  TerminalStatus,
} from '../../map/types'

/**
 * Organization DTO for map / partner surfaces.
 * Never claim demo rows as live Sber terminals.
 */
export type PartnerOrganization = {
  id: string
  terminalId: string
  title: string
  address: string
  category: PlaceCategory
  provenance: PlaceProvenance
  terminalStatus: TerminalStatus
  longitude: number
  latitude: number
  rewardPreview: string
  qualifyingAction: string
  directionsUrl?: string
  /** True when visit confirmation is demo-only in this build. */
  demoVisitOnly: boolean
}

export type PartnerQuery = {
  regionId?: 'yakutia' | 'yakutsk' | 'all'
  category?: PlaceCategory | 'all'
  search?: string
  provenance?: PlaceProvenance | 'all'
}

export function placeToOrganization(place: MapPlace): PartnerOrganization {
  return {
    id: place.placeId,
    terminalId: place.terminalId,
    title: place.title,
    address: place.address,
    category: place.category,
    provenance: place.provenance,
    terminalStatus: place.terminalStatus,
    longitude: place.longitude,
    latitude: place.latitude,
    rewardPreview: place.rewardPreview,
    qualifyingAction: place.qualifyingAction,
    directionsUrl: place.directionsUrl,
    demoVisitOnly: place.rewardRule.kind === 'verified_visit',
  }
}
