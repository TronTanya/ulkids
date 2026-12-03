import { memo } from 'react'
import type { BakedMap } from './bakedTypes'

/**
 * Kid-style rendering of the real (OSM-derived) Yakutsk map.
 * Fills are static; road widths are given in screen pixels and converted to
 * world units for the current zoom bucket, so streets stay chunky and soft
 * at any zoom instead of turning into hairlines.
 */

const FILL = {
  residential: '#FFF6E4',
  industrial: '#F6F1EC',
  aerodrome: '#EEF1F8',
  meadow: '#DDF3C6',
  wetland: '#D3F0E5',
  wood: '#C3EBAE',
  park: '#B4EAA2',
  pitch: '#9EDF8B',
  sand: '#FFE8A3',
  water: '#8BD6FF',
} as const

export const BakedFills = memo(function BakedFills({ map }: { map: BakedMap }) {
  const L = map.layers
  return (
    <g>
      <defs>
        <pattern id="kym-trees" width="160" height="160" patternUnits="userSpaceOnUse">
          <circle cx="40" cy="44" r="16" fill="#9ADB86" />
          <circle cx="120" cy="118" r="13" fill="#9ADB86" />
        </pattern>
        <pattern id="kym-waves-b" width="420" height="220" patternUnits="userSpaceOnUse">
          <path d="M20 110 q45 -40 90 0 t90 0" fill="none" stroke="#C8EEFF" strokeWidth="16" strokeLinecap="round" />
          <path d="M230 30 q45 -40 90 0" fill="none" stroke="#C8EEFF" strokeWidth="12" strokeLinecap="round" />
        </pattern>
      </defs>
      {L.wood ? (
        <>
          <path d={L.wood} fill={FILL.wood} />
          <path d={L.wood} fill="url(#kym-trees)" />
        </>
      ) : null}
      {L.built ? (
        <path d={L.built} fill={FILL.residential} stroke={FILL.residential} strokeWidth="130" strokeLinejoin="round" />
      ) : null}
      {L.residential ? (
        <path d={L.residential} fill={FILL.residential} stroke="none" strokeWidth="0" strokeLinejoin="round" />
      ) : null}
      {L.industrial ? <path d={L.industrial} fill={FILL.industrial} /> : null}
      {L.aerodrome ? <path d={L.aerodrome} fill={FILL.aerodrome} /> : null}
      {L.meadow ? <path d={L.meadow} fill={FILL.meadow} /> : null}
      {L.wetland ? <path d={L.wetland} fill={FILL.wetland} /> : null}
      {L.park ? (
        <>
          <path d={L.park} fill={FILL.park} stroke="#FFFFFF" strokeWidth="10" strokeLinejoin="round" />
          <path d={L.park} fill="url(#kym-trees)" opacity="0.7" />
        </>
      ) : null}
      {L.pitch ? <path d={L.pitch} fill={FILL.pitch} stroke="#FFFFFF" strokeWidth="6" /> : null}
      {L.sand ? <path d={L.sand} fill={FILL.sand} /> : null}
      {L.water ? (
        <>
          <path d={L.water} fill={FILL.water} fillRule="evenodd" stroke="#FFFFFF" strokeWidth="5" strokeLinejoin="round" />
          <path d={L.water} fill="url(#kym-waves-b)" fillRule="evenodd" />
        </>
      ) : null}
    </g>
  )
})

type StrokeSpec = { d?: string; color: string; px: number; dash?: [number, number]; cap?: 'round' | 'butt' }

function Stroke({ spec, k }: { spec: StrokeSpec; k: number }) {
  if (!spec.d) return null
  return (
    <path
      d={spec.d}
      fill="none"
      stroke={spec.color}
      strokeWidth={spec.px * k}
      strokeLinecap={spec.cap ?? 'round'}
      strokeLinejoin="round"
      strokeDasharray={spec.dash ? `${spec.dash[0] * k} ${spec.dash[1] * k}` : undefined}
    />
  )
}

/** Zoom bucket → multiplier. Roads grow a bit when zooming in. */
export function roadBoost(s: number): number {
  return Math.min(2.4, Math.max(0.55, (s / 0.11) ** 0.55))
}

export const BakedLines = memo(function BakedLines({
  map,
  bucket,
}: {
  map: BakedMap
  /** Quantised scale (px per metre) to avoid re-rendering on every frame. */
  bucket: number
}) {
  const L = map.layers
  const s = bucket
  const boost = roadBoost(s)
  /** px → world units at this zoom. */
  const k = boost / s
  const kFixed = 1 / s
  const showMinor = s >= 0.045
  const showService = s >= 0.2
  const showPaths = s >= 0.3

  return (
    <g>
      <Stroke k={kFixed} spec={{ d: L.stream, color: '#8BD6FF', px: 1.6 }} />
      <Stroke k={kFixed} spec={{ d: L.river_line, color: '#8BD6FF', px: 4 }} />
      {L.runway ? <path d={L.runway} fill="none" stroke="#C5D0DE" strokeWidth={50} strokeLinecap="butt" /> : null}
      <Stroke k={kFixed} spec={{ d: L.taxiway, color: '#D5DEEA', px: 2 }} />
      <Stroke k={kFixed} spec={{ d: L.rail, color: '#B7BED0', px: 2.6 }} />
      <Stroke k={kFixed} spec={{ d: L.rail, color: '#FFFFFF', px: 1.4, dash: [5, 5], cap: 'butt' }} />

      {showPaths ? <Stroke k={kFixed} spec={{ d: L.path, color: '#F4A9BC', px: 1.4, dash: [3, 4] }} /> : null}
      {showService ? <Stroke k={k} spec={{ d: L.road_track, color: '#EADCBC', px: 1.6, dash: [4, 4] }} /> : null}

      {/* casings */}
      {showService ? <Stroke k={k} spec={{ d: L.road_service, color: '#EADFC6', px: 2.6 }} /> : null}
      {showMinor ? <Stroke k={k} spec={{ d: L.road_minor, color: '#EADFC6', px: 4.2 }} /> : null}
      {showMinor ? <Stroke k={k} spec={{ d: L.road_pedestrian, color: '#F7D6DE', px: 4.2 }} /> : null}
      <Stroke k={k} spec={{ d: L.road_tertiary, color: '#E5D2A6', px: 6.4 }} />
      <Stroke k={k} spec={{ d: L.road_secondary, color: '#F2C14E', px: 8 }} />
      <Stroke k={k} spec={{ d: L.road_major, color: '#F4B400', px: 9.5 }} />

      {/* fills */}
      {showService ? <Stroke k={k} spec={{ d: L.road_service, color: '#FFFFFF', px: 1.6 }} /> : null}
      {showMinor ? <Stroke k={k} spec={{ d: L.road_minor, color: '#FFFFFF', px: 2.8 }} /> : null}
      {showMinor ? <Stroke k={k} spec={{ d: L.road_pedestrian, color: '#FFF3F6', px: 2.8 }} /> : null}
      <Stroke k={k} spec={{ d: L.road_tertiary, color: '#FFFFFF', px: 4.6 }} />
      <Stroke k={k} spec={{ d: L.road_secondary, color: '#FFE79A', px: 6 }} />
      <Stroke k={k} spec={{ d: L.road_major, color: '#FFD94A', px: 7 }} />
      {s >= 0.12 ? (
        <Stroke k={k} spec={{ d: L.road_major, color: '#FFFFFF', px: 1, dash: [6, 8], cap: 'butt' }} />
      ) : null}
    </g>
  )
})

/** Quantise scale into ~12% steps so road widths update smoothly but rarely. */
export function scaleBucket(s: number): number {
  const step = Math.log(1.12)
  return Math.exp(Math.round(Math.log(s) / step) * step)
}

/**
 * Building footprints in toy style: warm pastel blocks with a soft "shadow"
 * copy underneath so houses read as little 3D boxes. Only the ~800 m cells
 * that intersect the screen are drawn.
 */
export function BakedBuildings({
  map,
  view,
  w,
  h,
}: {
  map: BakedMap
  view: { x: number; y: number; s: number }
  w: number
  h: number
}) {
  if (!map.buildings || view.s < 0.09) return null
  // Rotation-safe visible radius in world metres.
  const r = Math.hypot(w, h) / 2 / view.s
  const x0 = view.x - r
  const x1 = view.x + r
  const y0 = view.y - r
  const y1 = view.y + r
  const cells = map.buildings.filter(
    (c) => c.b[2] >= x0 && c.b[0] <= x1 && c.b[3] >= y0 && c.b[1] <= y1,
  )
  const px = 1 / view.s
  const lift = Math.min(3, Math.max(1.2, view.s * 6)) * px
  return (
    <g>
      <g transform={`translate(0 ${lift})`} fill="#E3A97C" fillOpacity="0.55">
        {cells.map((c, i) => (
          <path key={`s${i}`} d={c.d} />
        ))}
      </g>
      <g fill="#FFD1A6" stroke="#FFFFFF" strokeWidth={1.3 * px} strokeLinejoin="round">
        {cells.map((c, i) => (
          <path key={`b${i}`} d={c.d} />
        ))}
      </g>
    </g>
  )
}
