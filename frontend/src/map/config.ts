/** Camera presets — coordinates are always [longitude, latitude] for MapGL. */
export type CameraPreset = {
  id: 'yakutia' | 'yakutsk'
  label: string
  center: [number, number]
  zoom: number
}

export const CAMERA_YAKUTIA: CameraPreset = {
  id: 'yakutia',
  label: 'Якутия',
  // Approximate geographic center of the Republic of Sakha
  center: [129.7, 64.0],
  zoom: 4.6,
}

export const CAMERA_YAKUTSK: CameraPreset = {
  id: 'yakutsk',
  label: 'Якутск',
  // Center of city POIs (school / museum / cinema / park by Tuymaada)
  center: [129.73, 62.031],
  zoom: 13,
}

/** The kids map stays inside Yakutsk: no panning off to the tundra. */
export const YAKUTSK_BOUNDS = {
  southWest: [129.5, 61.94],
  northEast: [129.95, 62.13],
}
export const YAKUTSK_MIN_ZOOM = 11.5

/** Rough bounding box for “is the user in Yakutia?” checks. */
export const YAKUTIA_BOUNDS = {
  minLng: 105.0,
  maxLng: 163.0,
  minLat: 55.0,
  maxLat: 73.5,
}

/** Below this zoom, markers are clustered; at/above city zoom they split. */
export const CITY_ZOOM = 11
export const CLUSTER_DISABLE_ZOOM = 12

export function getMapKey(): string {
  return (import.meta.env.VITE_2GIS_MAP_KEY ?? '').trim()
}

export function getMapStyleId(): string | undefined {
  const id = (import.meta.env.VITE_2GIS_STYLE_ID ?? '').trim()
  return id || undefined
}

export function isInsideYakutia(lng: number, lat: number): boolean {
  return (
    lng >= YAKUTIA_BOUNDS.minLng &&
    lng <= YAKUTIA_BOUNDS.maxLng &&
    lat >= YAKUTIA_BOUNDS.minLat &&
    lat <= YAKUTIA_BOUNDS.maxLat
  )
}

export function supportsWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(
      canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    )
  } catch {
    return false
  }
}

export {
  CATEGORY_MARKER_ICON,
  CLUSTER_MARKER_ICON,
  MARKER_ANCHOR,
  MARKER_HOVER_ANCHOR,
  MARKER_HOVER_SIZE,
  MARKER_SIZE,
  USER_MARKER_ANCHOR,
  USER_MARKER_ICON,
  USER_MARKER_SIZE,
  CLUSTER_SIZE,
  CLUSTER_HOVER_SIZE,
} from './markers'

/** @deprecated use CATEGORY_MARKER_ICON / CLUSTER_MARKER_ICON */
export { CLUSTER_MARKER_ICON as TERMINAL_MARKER_ICON } from './markers'
