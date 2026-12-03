import type { PlaceCategory } from './types'
import pinSchool from '../assets/brand/pins/school.png'
import pinMuseum from '../assets/brand/pins/museum.png'
import pinCinema from '../assets/brand/pins/cinema.png'
import pinPark from '../assets/brand/pins/park.png'
import pinCafe from '../assets/brand/pins/cafe.png'
import pinShop from '../assets/brand/pins/shop.png'
import pinFun from '../assets/brand/pins/entertainment.png'
import pinMig from '../assets/brand/pins/mig.png'

function svgUrl(svg: string): string {
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

/** Kid-style category pins from the «Улыбка» Figma library. */
export const CATEGORY_MARKER_ICON: Record<PlaceCategory, string> = {
  school: pinSchool,
  museum: pinMuseum,
  cinema: pinCinema,
  park: pinPark,
  cafe: pinCafe,
  shop: pinShop,
  entertainment: pinFun,
}

/** Per-place pin overrides. */
export const PLACE_MARKER_ICON: Record<string, string> = {
  'place-partner-cafe': pinCafe,
  'place-kyo-1': pinShop,
}

export function markerIconFor(
  placeId: string,
  category: PlaceCategory,
): string {
  return PLACE_MARKER_ICON[placeId] ?? CATEGORY_MARKER_ICON[category]
}

/** Round green «bubble» for clusters; the count is drawn on top by MapGL. */
export const CLUSTER_MARKER_ICON = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2BE04F"/>
      <stop offset="1" stop-color="#0DB334"/>
    </linearGradient>
    <filter id="s" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0DB334" flood-opacity="0.35"/>
    </filter>
  </defs>
  <g filter="url(#s)">
    <circle cx="28" cy="28" r="23" fill="url(#g)" stroke="#fff" stroke-width="4"/>
    <ellipse cx="21" cy="18" rx="7" ry="4" fill="#fff" fill-opacity="0.35"/>
  </g>
</svg>`)
export const CLUSTER_SIZE: [number, number] = [56, 56]
export const CLUSTER_HOVER_SIZE: [number, number] = [62, 62]

/** «Я здесь» — Mig pin from the Figma library (tip at the bottom). */
export const USER_MARKER_ICON = pinMig
export const USER_MARKER_SIZE: [number, number] = [46, 57]
export const USER_MARKER_ANCHOR: [number, number] = [23, 55]

/**
 * Figma pins are square; the tip sits at ~90% of the height.
 * Keep the anchor on the tip so it lands exactly on the POI coordinate.
 */
export const MARKER_SIZE: [number, number] = [56, 56]
export const MARKER_HOVER_SIZE: [number, number] = [64, 64]
export const MARKER_ANCHOR: [number, number] = [28, 51]
export const MARKER_HOVER_ANCHOR: [number, number] = [32, 58]
