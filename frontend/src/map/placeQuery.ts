import type { MapFilterId, MapPlace, MapRegionId, PlaceProvenance } from './types'

export type PlaceQuery = {
  regionId?: MapRegionId | 'all'
  category?: MapFilterId
  search?: string
  provenance?: PlaceProvenance | 'all'
}

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Pure filter used by MapScreen, PartnerService, and list fallback. */
export function queryPlaces(
  places: MapPlace[],
  query: PlaceQuery = {},
): MapPlace[] {
  const regionId = query.regionId ?? 'all'
  const category = query.category ?? 'all'
  const provenance = query.provenance ?? 'all'
  const search = normalize(query.search ?? '')

  return places.filter((place) => {
    if (regionId !== 'all' && place.regionId !== regionId) {
      // Yakutia overview includes Yakutsk city POIs.
      if (!(regionId === 'yakutia' && place.regionId === 'yakutsk')) {
        return false
      }
    }
    if (category !== 'all' && place.category !== category) return false
    if (provenance !== 'all' && place.provenance !== provenance) return false
    if (!search) return true
    const haystack = normalize(
      `${place.title} ${place.address} ${place.placeId} ${place.terminalId}`,
    )
    return haystack.includes(search)
  })
}

/** @deprecated prefer queryPlaces */
export function filterPlaces(
  filter: MapFilterId,
  places: MapPlace[],
): MapPlace[] {
  return queryPlaces(places, { category: filter })
}

export function searchPlacesByName(
  places: MapPlace[],
  search: string,
): MapPlace[] {
  return queryPlaces(places, { search })
}
