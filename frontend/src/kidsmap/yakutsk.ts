/**
 * "Casual Yakutsk" — a hand-simplified, kid-friendly drawing of the city.
 * Shapes follow the real layout (Lena channel on the east, lake Saisary,
 * prospekt Lenina, the airport to the north, tracts leaving the city), but
 * are intentionally rounded and simplified like a picture-book map.
 * All coordinates are WGS‑84 [lng, lat], i.e. 2GIS-compatible.
 */
import { project, type LngLat, type Point } from './geo'

const P = (pts: LngLat[]): Point[] => pts.map(project)

/** Smooth closed/open path through points (Catmull-Rom → cubic Bézier). */
export function smoothPath(_points: Point[], _closed: boolean): string {
  return '';
}

export function polyPath(_points: Point[]): string {
  return '';
}

/** Ellipse polygon (for lakes/ponds), rotation in degrees. */
function blob(
  center: LngLat,
  rx: number,
  ry: number,
  rot = 0,
  wobble = 0.08,
  count = 10,
): Point[] {
  const [cx, cy] = project(center)
  const a = (rot * Math.PI) / 180
  return Array.from({ length: count }, (_, i) => {
    const t = (i / count) * Math.PI * 2
    const k = 1 + wobble * Math.sin(i * 2.7)
    const x = Math.cos(t) * rx * k
    const y = Math.sin(t) * ry * k
    return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)] as Point
  })
}

/* ---------- water ---------- */

/** West bank of the Lena city channel (Gorodskaya protoka), south → north. */
const LENA_BANK: LngLat[] = [
  [129.708, 61.955],
  [129.742, 61.972],
  [129.765, 61.99],
  [129.779, 62.012],
  [129.787, 62.035],
  [129.795, 62.058],
  [129.801, 62.08],
  [129.812, 62.1],
  [129.826, 62.125],
]

export const LENA_PATH = smoothPath(
  P([...LENA_BANK, [129.95, 62.14], [129.95, 61.94], [129.7, 61.94]]),
  true,
)
/** Bank line alone — drawn as a white "shore" stroke. */
export const LENA_SHORE = smoothPath(P(LENA_BANK), false)

/** Sandy/green islands between the channels. */
export const ISLANDS = [
  smoothPath(
    P([
      [129.81, 61.985],
      [129.828, 62.01],
      [129.838, 62.045],
      [129.842, 62.08],
      [129.85, 62.105],
      [129.858, 62.1],
      [129.856, 62.06],
      [129.848, 62.02],
      [129.83, 61.99],
    ]),
    true,
  ),
  smoothPath(
    P([
      [129.872, 61.975],
      [129.884, 62.0],
      [129.889, 62.03],
      [129.897, 62.03],
      [129.894, 61.995],
      [129.88, 61.972],
    ]),
    true,
  ),
]

export const LAKES = [
  { id: 'saisary', path: smoothPath(blob([129.7045, 62.0438], 720, 330, -18), true) },
  { id: 'teploe', path: smoothPath(blob([129.7215, 62.0335], 160, 95, 20), true) },
  { id: 'beloe', path: smoothPath(blob([129.6835, 62.0185], 260, 150, 35), true) },
  { id: 'pond-n', path: smoothPath(blob([129.748, 62.063], 200, 110, 10), true) },
  { id: 'pond-s', path: smoothPath(blob([129.712, 61.997], 230, 120, -30), true) },
]

/* ---------- land ---------- */

/** Built-up area of the city (blocks are clipped to this shape). */
export const CITY_PATH = smoothPath(
  P([
    [129.652, 62.03],
    [129.66, 62.008],
    [129.688, 61.99],
    [129.722, 61.98],
    [129.752, 61.985],
    [129.772, 62.012],
    [129.781, 62.038],
    [129.79, 62.065],
    [129.796, 62.088],
    [129.787, 62.106],
    [129.758, 62.104],
    [129.742, 62.085],
    [129.715, 62.072],
    [129.68, 62.06],
    [129.66, 62.05],
  ]),
  true,
)

export const PARKS = [
  // Around lake Saisary and the Tuymaada stadium
  smoothPath(blob([129.709, 62.0395], 1050, 560, -18, 0.12, 12), true),
  // Central park of culture and leisure
  smoothPath(blob([129.7265, 62.0215], 380, 230, 25, 0.12), true),
  // Green square by the river near the museum
  smoothPath(blob([129.757, 62.0335], 260, 170, 30, 0.1), true),
  // Botanical / forest park in the north
  smoothPath(blob([129.733, 62.077], 520, 300, 15, 0.12), true),
]

/** Taiga hills around the city (Chochur-Muran side). */
export const FORESTS = [
  smoothPath(blob([129.63, 62.0], 2200, 1500, 20, 0.15, 12), true),
  smoothPath(blob([129.64, 62.095], 2400, 1400, -10, 0.15, 12), true),
  smoothPath(blob([129.7, 62.118], 1800, 700, 0, 0.15, 12), true),
]

/* ---------- roads ---------- */

export type Road = { id: string; path: string; kind: 'main' | 'tract' | 'street' }

/** Bearing of the central street grid (along prospekt Lenina). */
const GRID_DIR = project([129.768, 62.036])
const GRID_ORIGIN = project([129.733, 62.0285])

export const ROADS: Road[] = [
  {
    id: 'lenina',
    kind: 'main',
    path: smoothPath(
      P([
        [129.69, 62.0185],
        [129.712, 62.0235],
        [129.733, 62.0285],
        [129.748, 62.0318],
        [129.768, 62.036],
      ]),
      false,
    ),
  },
  {
    id: 'kirova',
    kind: 'main',
    path: smoothPath(
      P([
        [129.705, 62.0105],
        [129.735, 62.0185],
        [129.762, 62.0255],
      ]),
      false,
    ),
  },
  {
    id: 'oyunskogo',
    kind: 'main',
    path: smoothPath(
      P([
        [129.718, 62.046],
        [129.726, 62.035],
        [129.733, 62.0285],
        [129.742, 62.016],
        [129.75, 61.996],
      ]),
      false,
    ),
  },
  {
    id: 'lermontova',
    kind: 'main',
    path: smoothPath(
      P([
        [129.675, 62.058],
        [129.698, 62.044],
        [129.716, 62.034],
        [129.737, 62.02],
        [129.748, 62.006],
      ]),
      false,
    ),
  },
  {
    id: 'airport-road',
    kind: 'main',
    path: smoothPath(
      P([
        [129.748, 62.0318],
        [129.755, 62.05],
        [129.762, 62.07],
        [129.768, 62.088],
      ]),
      false,
    ),
  },
  {
    id: 'vilyuisky-tract',
    kind: 'tract',
    path: smoothPath(
      P([
        [129.698, 62.044],
        [129.67, 62.05],
        [129.64, 62.062],
        [129.6, 62.07],
      ]),
      false,
    ),
  },
  {
    id: 'pokrovsky-tract',
    kind: 'tract',
    path: smoothPath(
      P([
        [129.705, 62.0105],
        [129.69, 61.995],
        [129.665, 61.975],
        [129.63, 61.955],
      ]),
      false,
    ),
  },
  {
    id: 'sergelyakh',
    kind: 'tract',
    path: smoothPath(
      P([
        [129.675, 62.058],
        [129.69, 62.08],
        [129.7, 62.1],
        [129.71, 62.125],
      ]),
      false,
    ),
  },
]

/** Regular little streets: a grid aligned with prospekt Lenina, clipped to the city. */
export const STREET_GRID: string = (() => {
  const dx = GRID_DIR[0] - GRID_ORIGIN[0]
  const dy = GRID_DIR[1] - GRID_ORIGIN[1]
  const len = Math.hypot(dx, dy)
  const ux = dx / len
  const uy = dy / len
  const vx = -uy
  const vy = ux
  const step = 230
  const span = 9000
  const parts: string[] = []
  for (let k = -span; k <= span; k += step) {
    const ax = GRID_ORIGIN[0] + vx * k
    const ay = GRID_ORIGIN[1] + vy * k
    parts.push(polyPath([[ax - ux * span, ay - uy * span], [ax + ux * span, ay + uy * span]]))
    const bx = GRID_ORIGIN[0] + ux * k
    const by = GRID_ORIGIN[1] + uy * k
    parts.push(polyPath([[bx - vx * span, by - vy * span], [bx + vx * span, by + vy * span]]))
  }
  return parts.join('')
})()

/* ---------- airport ---------- */

export const RUNWAY = polyPath(P([[129.758, 62.083], [129.786, 62.1]]))
export const AIRPORT_POINT: LngLat = [129.771, 62.093]

/* ---------- decorations (picture-book details) ---------- */

export type Decor = {
  kind: 'tree' | 'fir' | 'boat' | 'fish' | 'mammoth' | 'house' | 'snowflake'
  at: LngLat
  size?: number
}

export const DECOR: Decor[] = [
  // firs in the taiga
  ...([
    [129.615, 61.99],
    [129.628, 62.006],
    [129.64, 61.985],
    [129.622, 62.088],
    [129.645, 62.1],
    [129.635, 62.082],
    [129.66, 62.11],
    [129.69, 62.118],
    [129.712, 62.116],
    [129.652, 61.975],
    [129.608, 62.04],
  ] as LngLat[]).map((at) => ({ kind: 'fir' as const, at, size: 520 })),
  // round trees in parks
  ...([
    [129.7, 62.0365],
    [129.716, 62.0375],
    [129.714, 62.044],
    [129.694, 62.047],
    [129.7245, 62.0205],
    [129.729, 62.0225],
    [129.756, 62.0325],
    [129.729, 62.078],
    [129.738, 62.075],
  ] as LngLat[]).map((at) => ({ kind: 'tree' as const, at, size: 220 })),
  { kind: 'boat', at: [129.808, 62.03], size: 520 },
  { kind: 'boat', at: [129.864, 62.07], size: 440 },
  { kind: 'fish', at: [129.8, 61.995], size: 360 },
  { kind: 'fish', at: [129.87, 62.035], size: 320 },
  { kind: 'mammoth', at: [129.655, 62.015], size: 900 },
  { kind: 'snowflake', at: [129.62, 62.03], size: 360 },
  { kind: 'snowflake', at: [129.885, 62.11], size: 380 },
  { kind: 'snowflake', at: [129.78, 61.965], size: 300 },
]

/* ---------- labels (drawn upright on top) ---------- */

export type MapLabel = {
  id: string
  text: string
  at: LngLat
  kind: 'water' | 'district' | 'street' | 'poi'
  /** Hide below this px-per-metre scale. */
  minScale?: number
}

export const LABELS: MapLabel[] = [
  { id: 'yakutsk', text: 'Якутск', at: [129.73, 62.062], kind: 'district', minScale: 0 },
  { id: 'lena', text: 'р. Лена', at: [129.79, 61.992], kind: 'water', minScale: 0 },
  { id: 'saisary', text: 'оз. Сайсары', at: [129.6907, 62.0147], kind: 'water', minScale: 0.08 },
  { id: 'lenina', text: 'пр. Ленина', at: [129.7225, 62.0262], kind: 'street', minScale: 0.18 },
  { id: 'airport', text: 'Аэропорт', at: [129.771, 62.0965], kind: 'poi', minScale: 0.05 },
]
