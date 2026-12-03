import { readFileSync } from 'node:fs'

/** Place catalog exported from the frontend (npm run export:catalog). */
export type Place = {
  placeId: string
  terminalId: string
  category: string
  title: string
  address: string
  longitude: number
  latitude: number
  terminalStatus: 'available' | 'unavailable' | 'maintenance'
  provenance: string
  regionId: string
  badgeId: string | null
  outfitId: string | null
  rewardRule: { kind: 'first_purchase' | 'verified_visit' | 'none' } & Record<string, unknown>
  directionsUrl?: string
  rewardPreview: string
  qualifyingAction: string
}

export function loadPlaces(): Place[] {
  const url = new URL('./data/places.json', import.meta.url)
  return JSON.parse(readFileSync(url, 'utf-8')) as Place[]
}
