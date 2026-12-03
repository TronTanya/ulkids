/**
 * Projection + camera math for the built-in kids map of Yakutsk.
 *
 * Coordinates are WGS‑84 [longitude, latitude] — the same system 2GIS uses,
 * so every place/point here can be passed to 2GIS (MapGL, links) unchanged.
 * World units are metres in a local equirectangular projection around the
 * city centre (accurate to well under 1% inside the city).
 */

export type LngLat = [number, number]
export type Point = [number, number]

export const ORIGIN: LngLat = [129.73, 62.031]
const M_PER_DEG_LAT = 110_540
const M_PER_DEG_LNG = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180)

/** Area drawn by the kids map (also the camera limit). */
export const EXTENT = {
  west: 129.6,
  east: 129.86,
  south: 61.96,
  north: 62.115,
}

export function project([lng, lat]: LngLat): Point {
  return [(lng - ORIGIN[0]) * M_PER_DEG_LNG, (ORIGIN[1] - lat) * M_PER_DEG_LAT]
}

export function unproject([x, y]: Point): LngLat {
  return [x / M_PER_DEG_LNG + ORIGIN[0], ORIGIN[1] - y / M_PER_DEG_LAT]
}

export const WORLD_MIN = project([EXTENT.west, EXTENT.north])
export const WORLD_MAX = project([EXTENT.east, EXTENT.south])

export function insideExtent([lng, lat]: LngLat): boolean {
  return (
    lng >= EXTENT.west &&
    lng <= EXTENT.east &&
    lat >= EXTENT.south &&
    lat <= EXTENT.north
  )
}

/** Great-circle distance in metres (haversine). */
export function distanceM(a: LngLat, b: LngLat): number {
  const toRad = Math.PI / 180
  const dLat = (b[1] - a[1]) * toRad
  const dLng = (b[0] - a[0]) * toRad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * For a point outside the drawn area: where its direction from the city
 * centre crosses the map edge (with a small inset), so we can show a
 * "far away" signpost instead of losing the place.
 */
export function edgePoint(target: LngLat, inset = 1100): Point {
  const [tx, ty] = project(target)
  const minX = WORLD_MIN[0] + inset
  const minY = WORLD_MIN[1] + inset
  const maxX = WORLD_MAX[0] - inset
  const maxY = WORLD_MAX[1] - inset
  let t = 1
  if (tx > maxX) t = Math.min(t, maxX / tx)
  if (tx < minX) t = Math.min(t, minX / tx)
  if (ty > maxY) t = Math.min(t, maxY / ty)
  if (ty < minY) t = Math.min(t, minY / ty)
  return [tx * t, ty * t]
}

/** Camera: centre in world metres, scale in px per metre, bearing in degrees. */
export type View = { x: number; y: number; s: number; r: number }

export const MIN_SCALE = 0.035
export const MAX_SCALE = 1.2
export const DEFAULT_VIEW: View = { x: 250, y: 0, s: 0.11, r: 0 }

export function normalizeBearing(r: number): number {
  const n = ((r % 360) + 360) % 360
  return n > 180 ? n - 360 : n
}

export function clampView(view: View): View {
  const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.s))
  return {
    s,
    r: normalizeBearing(view.r),
    x: Math.min(WORLD_MAX[0], Math.max(WORLD_MIN[0], view.x)),
    y: Math.min(WORLD_MAX[1], Math.max(WORLD_MIN[1], view.y)),
  }
}

/** World metres → screen px for a viewport of size w×h. */
export function worldToScreen(
  [wx, wy]: Point,
  view: View,
  w: number,
  h: number,
): Point {
  const a = (-view.r * Math.PI) / 180
  const dx = (wx - view.x) * view.s
  const dy = (wy - view.y) * view.s
  return [
    w / 2 + dx * Math.cos(a) - dy * Math.sin(a),
    h / 2 + dx * Math.sin(a) + dy * Math.cos(a),
  ]
}

/** Screen px → world metres (inverse of worldToScreen). */
export function screenToWorld(
  [sx, sy]: Point,
  view: View,
  w: number,
  h: number,
): Point {
  const a = (view.r * Math.PI) / 180
  const dx = sx - w / 2
  const dy = sy - h / 2
  return [
    view.x + (dx * Math.cos(a) - dy * Math.sin(a)) / view.s,
    view.y + (dx * Math.sin(a) + dy * Math.cos(a)) / view.s,
  ]
}

/** Zoom/rotate around a fixed screen point (pinch centre, wheel cursor). */
export function transformAround(
  view: View,
  anchor: Point,
  scaleFactor: number,
  bearingDelta: number,
  w: number,
  h: number,
): View {
  const world = screenToWorld(anchor, view, w, h)
  const next: View = {
    ...view,
    s: Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.s * scaleFactor)),
    r: view.r + bearingDelta,
  }
  // Put the same world point back under the anchor.
  const moved = screenToWorld(anchor, next, w, h)
  return clampView({
    ...next,
    x: next.x + (world[0] - moved[0]),
    y: next.y + (world[1] - moved[1]),
  })
}

/** Pan by a screen-space delta. */
export function panBy(view: View, dx: number, dy: number): View {
  const a = (view.r * Math.PI) / 180
  return clampView({
    ...view,
    x: view.x - (dx * Math.cos(a) - dy * Math.sin(a)) / view.s,
    y: view.y - (dx * Math.sin(a) + dy * Math.cos(a)) / view.s,
  })
}

/** Zoom levels in 2GIS/web-mercator terms ↔ our px-per-metre scale. */
export function scaleForZoom(zoom: number, lat = ORIGIN[1]): number {
  const metresPerPx =
    (156_543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom
  return 1 / metresPerPx
}

/** SVG transform attribute for the world group. */
export function svgTransform(view: View, w: number, h: number): string {
  return `translate(${w / 2} ${h / 2}) rotate(${-view.r}) scale(${view.s}) translate(${-view.x} ${-view.y})`
}

/**
 * Keep the whole screen inside the drawn area: the fully zoomed-out view is
 * the city frame, and panning stops at its edges (also when rotated).
 */
export function clampViewport(view: View, w: number, h: number): View {
  const v = clampView(view)
  if (w <= 0 || h <= 0) return v
  const a = (v.r * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const sn = Math.abs(Math.sin(a))
  const extW = WORLD_MAX[0] - WORLD_MIN[0]
  const extH = WORLD_MAX[1] - WORLD_MIN[1]
  const minS = Math.max((w * c + h * sn) / extW, (w * sn + h * c) / extH)
  const s = Math.min(MAX_SCALE, Math.max(v.s, minS))
  const hx = (w * c + h * sn) / 2 / s
  const hy = (w * sn + h * c) / 2 / s
  const fit = (val: number, lo: number, hi: number, half: number) =>
    hi - lo <= half * 2 ? (lo + hi) / 2 : Math.min(hi - half, Math.max(lo + half, val))
  return {
    ...v,
    s,
    x: fit(v.x, WORLD_MIN[0], WORLD_MAX[0], hx),
    y: fit(v.y, WORLD_MIN[1], WORLD_MAX[1], hy),
  }
}
