import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react'
import { markerIconFor, USER_MARKER_ICON } from '../map/markers'
import { buildAdventureTrail } from '../map/trail'
import type { MapPlace, UserFix } from '../map/types'
import {
  DEFAULT_VIEW,
  clampView,
  clampViewport,
  distanceM,
  edgePoint,
  insideExtent,
  ORIGIN,
  panBy,
  project,
  scaleForZoom,
  svgTransform,
  transformAround,
  worldToScreen,
  WORLD_MAX,
  WORLD_MIN,
  type LngLat,
  type Point,
  type View,
} from './geo'
import {
  CITY_PATH,
  DECOR,
  FORESTS,
  ISLANDS,
  LABELS,
  LAKES,
  LENA_PATH,
  LENA_SHORE,
  PARKS,
  ROADS,
  RUNWAY,
  STREET_GRID,
  smoothPath,
  type Decor,
} from './yakutsk'
import { BakedBuildings, BakedFills, BakedLines, scaleBucket } from './BakedLayer'
import type { BakedMap } from './bakedTypes'
import './KidsYakutskMap.css'

export type KidsMapController = {
  zoomBy: (delta: number) => void
  rotateBy: (degrees: number) => void
  resetNorth: () => void
  centerOn: (lng: number, lat: number, zoom?: number) => void
}

type Props = {
  places: MapPlace[]
  userFix: UserFix | null
  followUser: boolean
  selectedId?: string | null
  onMarkerClick: (placeId: string) => void
  onUserDrag: () => void
  onBearingChange?: (bearing: number) => void
  controllerRef?: Ref<KidsMapController>
}

const TAP_SLOP = 6
const MARKER_W = 56
const MARKER_H = 56
const MARKER_ANCHOR_Y = 51

function lerpView(a: View, b: View, t: number): View {
  let dr = b.r - a.r
  if (dr > 180) dr -= 360
  if (dr < -180) dr += 360
  // Interpolate scale geometrically so zooming feels even.
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    s: a.s * (b.s / a.s) ** t,
    r: a.r + dr * t,
  }
}

const ease = (t: number) => 1 - (1 - t) ** 3

/* ---------- static picture-book layer (memoised, world units) ---------- */

const HOUSE_COLORS = ['#FF8FA3', '#7EC8FF', '#B69CFF', '#FFB86B', '#5FD38D']

function DecorShape({ d, index }: { d: Decor; index: number }) {
  const [x, y] = project(d.at)
  const s = d.size ?? 200
  switch (d.kind) {
    case 'fir':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <rect x="-6" y="18" width="12" height="18" rx="3" fill="#A86B3C" />
          <path d="M0 -40 L28 0 L14 0 L34 26 L-34 26 L-14 0 L-28 0 Z" fill="#2FB457" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
        </g>
      )
    case 'tree':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <rect x="-7" y="10" width="14" height="30" rx="4" fill="#A86B3C" />
          <circle r="34" fill="#4FCB63" stroke="#fff" strokeWidth="6" />
          <circle cx="-11" cy="-12" r="10" fill="#8BE596" />
        </g>
      )
    case 'boat':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <path d="M-40 10 L40 10 L28 30 L-28 30 Z" fill="#FF6B6B" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <path d="M0 -40 L0 8 L32 8 Z" fill="#fff" />
          <path d="M-4 -30 L-4 8 L-30 8 Z" fill="#FFE45C" />
        </g>
      )
    case 'fish':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <ellipse rx="34" ry="20" fill="#FFA94D" stroke="#fff" strokeWidth="5" />
          <path d="M28 0 L52 -18 L52 18 Z" fill="#FFA94D" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <circle cx="-16" cy="-5" r="5" fill="#2B2D42" />
        </g>
      )
    case 'mammoth':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <ellipse cx="6" cy="0" rx="40" ry="28" fill="#B07A52" stroke="#fff" strokeWidth="5" />
          <circle cx="-30" cy="-12" r="20" fill="#B07A52" stroke="#fff" strokeWidth="5" />
          <path d="M-44 -4 Q-52 22 -40 34" fill="none" stroke="#B07A52" strokeWidth="10" strokeLinecap="round" />
          <path d="M-36 6 Q-26 22 -12 18" fill="none" stroke="#FFF8E7" strokeWidth="6" strokeLinecap="round" />
          <rect x="-22" y="18" width="12" height="20" rx="5" fill="#8E5E3D" />
          <rect x="22" y="18" width="12" height="20" rx="5" fill="#8E5E3D" />
          <circle cx="-34" cy="-16" r="4" fill="#2B2D42" />
        </g>
      )
    case 'house': {
      const body = HOUSE_COLORS[index % HOUSE_COLORS.length]
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`}>
          <rect x="-30" y="-10" width="60" height="44" rx="6" fill={body} stroke="#fff" strokeWidth="6" />
          <path d="M-40 -6 L0 -42 L40 -6 Z" fill="#FF5A5F" stroke="#fff" strokeWidth="6" strokeLinejoin="round" />
          <rect x="-8" y="12" width="16" height="22" rx="3" fill="#fff" />
          <rect x="-24" y="2" width="11" height="11" rx="2" fill="#FFF6C9" />
          <rect x="13" y="2" width="11" height="11" rx="2" fill="#FFF6C9" />
        </g>
      )
    }
    case 'snowflake':
      return (
        <g transform={`translate(${x} ${y}) scale(${s / 100})`} stroke="#9FDBFF" strokeWidth="7" strokeLinecap="round">
          <path d="M0 -36 V36 M-31 -18 L31 18 M-31 18 L31 -18" />
        </g>
      )
    default:
      return null
  }
}

const StaticLayer = memo(function StaticLayer() {
  const pad = 20_000
  return (
    <g>
      <defs>
        <clipPath id="kym-city-clip">
          <path d={CITY_PATH} />
        </clipPath>
        <pattern id="kym-waves" width="420" height="220" patternUnits="userSpaceOnUse">
          <path d="M20 110 q45 -40 90 0 t90 0" fill="none" stroke="#C8EEFF" strokeWidth="18" strokeLinecap="round" />
          <path d="M230 30 q45 -40 90 0" fill="none" stroke="#C8EEFF" strokeWidth="14" strokeLinecap="round" />
        </pattern>
        <pattern id="kym-dots" width="240" height="240" patternUnits="userSpaceOnUse">
          <circle cx="60" cy="60" r="14" fill="#DDF3CF" />
          <circle cx="180" cy="170" r="10" fill="#DDF3CF" />
        </pattern>
      </defs>
      <rect
        x={WORLD_MIN[0] - pad}
        y={WORLD_MIN[1] - pad}
        width={WORLD_MAX[0] - WORLD_MIN[0] + pad * 2}
        height={WORLD_MAX[1] - WORLD_MIN[1] + pad * 2}
        fill="#EAF8DE"
      />
      <rect
        x={WORLD_MIN[0] - pad}
        y={WORLD_MIN[1] - pad}
        width={WORLD_MAX[0] - WORLD_MIN[0] + pad * 2}
        height={WORLD_MAX[1] - WORLD_MIN[1] + pad * 2}
        fill="url(#kym-dots)"
      />
      {FORESTS.map((d, i) => (
        <path key={`f${i}`} d={d} fill="#CBEDB8" />
      ))}

      {/* city blocks */}
      <path d={CITY_PATH} fill="#FFF3D6" stroke="#FFE2A3" strokeWidth="70" strokeLinejoin="round" />
      <g clipPath="url(#kym-city-clip)">
        <path d={STREET_GRID} stroke="#F3E1B8" strokeWidth="30" fill="none" />
        <path d={STREET_GRID} stroke="#FFFFFF" strokeWidth="18" fill="none" />
      </g>

      {PARKS.map((d, i) => (
        <path key={`p${i}`} d={d} fill="#B4EAA2" stroke="#FFFFFF" strokeWidth="34" strokeLinejoin="round" />
      ))}

      {/* water */}
      <path d={LENA_PATH} fill="#8BD6FF" />
      <path d={LENA_PATH} fill="url(#kym-waves)" />
      <path d={LENA_SHORE} fill="none" stroke="#FFFFFF" strokeWidth="70" strokeLinecap="round" />
      {ISLANDS.map((d, i) => (
        <g key={`i${i}`}>
          <path d={d} fill="#FFE8A3" stroke="#FFFFFF" strokeWidth="40" strokeLinejoin="round" />
        </g>
      ))}
      {LAKES.map((lake) => (
        <g key={lake.id}>
          <path d={lake.path} fill="#8BD6FF" stroke="#FFFFFF" strokeWidth="38" strokeLinejoin="round" />
          <path d={lake.path} fill="url(#kym-waves)" opacity="0.8" />
        </g>
      ))}

      {/* roads: tracts (white) under main avenues (yellow, with white dashes) */}
      {ROADS.filter((r) => r.kind === 'tract').map((r) => (
        <g key={r.id}>
          <path d={r.path} fill="none" stroke="#E9D6A8" strokeWidth="110" strokeLinecap="round" />
          <path d={r.path} fill="none" stroke="#FFFFFF" strokeWidth="74" strokeLinecap="round" />
        </g>
      ))}
      {ROADS.filter((r) => r.kind === 'main').map((r) => (
        <path key={`${r.id}-o`} d={r.path} fill="none" stroke="#F4B400" strokeWidth="105" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {ROADS.filter((r) => r.kind === 'main').map((r) => (
        <g key={r.id}>
          <path d={r.path} fill="none" stroke="#FFD94A" strokeWidth="75" strokeLinecap="round" strokeLinejoin="round" />
          <path d={r.path} fill="none" stroke="#FFFFFF" strokeWidth="10" strokeDasharray="45 55" strokeLinecap="round" />
        </g>
      ))}

      {/* airport */}
      <path d={RUNWAY} stroke="#C5D0DE" strokeWidth="170" strokeLinecap="round" />
      <path d={RUNWAY} stroke="#FFFFFF" strokeWidth="18" strokeDasharray="90 80" />

      {DECOR.map((d, i) => (
        <DecorShape key={`d${i}`} d={d} index={i} />
      ))}
    </g>
  )
})

const BakedBackground = memo(function BakedBackground() {
  const pad = 20_000
  return (
    <rect
      x={WORLD_MIN[0] - pad}
      y={WORLD_MIN[1] - pad}
      width={WORLD_MAX[0] - WORLD_MIN[0] + pad * 2}
      height={WORLD_MAX[1] - WORLD_MIN[1] + pad * 2}
      fill="#DDF2CC"
    />
  )
})

type ScreenLabel = { id: string; text: string; kind: string; p: Point }

/** Upright labels: hand-placed water/district names + real street names. */
function placeLabels(
  view: View,
  w: number,
  h: number,
  BAKED: BakedMap | null,
): ScreenLabel[] {
  const out: ScreenLabel[] = []
  const taken: Point[] = []
  const fits = (p: Point, margin: number) =>
    p[0] > margin && p[0] < w - margin && p[1] > 16 && p[1] < h - 16
  for (const label of LABELS) {
    if (BAKED && label.kind === 'street') continue
    if (view.s < (label.minScale ?? 0)) continue
    const p = worldToScreen(project(label.at), view, w, h)
    if (!fits(p, -60)) continue
    out.push({ id: label.id, text: label.text, kind: label.kind, p })
    taken.push(p)
  }
  if (BAKED && view.s >= 0.16) {
    for (const label of BAKED.labels) {
      if (out.length > 14) break
      const p = worldToScreen([label.x, label.y], view, w, h)
      if (!fits(p, 40)) continue
      if (taken.some((t) => Math.abs(t[0] - p[0]) < 110 && Math.abs(t[1] - p[1]) < 26)) continue
      taken.push(p)
      out.push({ id: `s-${label.text}`, text: label.text, kind: 'street', p })
    }
  }
  return out
}

/* ---------- component ---------- */

type PlaceView = {
  place: MapPlace
  world: Point
  far: boolean
  km: number
}

export function KidsYakutskMap({
  places,
  userFix,
  followUser,
  selectedId,
  onMarkerClick,
  onUserDrag,
  onBearingChange,
  controllerRef,
}: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 360, h: 480 })
  const sizeRef = useRef(size)
  sizeRef.current = size
  const [view, setViewRaw] = useState<View>(DEFAULT_VIEW)
  const setView = useCallback((next: View | ((v: View) => View)) => {
    setViewRaw((v) => {
      const target = typeof next === 'function' ? next(v) : next
      const { w: sw, h: sh } = sizeRef.current
      return clampViewport(target, sw, sh)
    })
  }, [])
  // The OSM-based city (~2 MB) is a separate chunk, loaded when the map opens.
  const [baked, setBaked] = useState<BakedMap | null>(null)
  const [bakedState, setBakedState] = useState<'loading' | 'ready' | 'none'>('loading')
  useEffect(() => {
    let alive = true
    import('./yakutskBaked')
      .then((m) => {
        if (!alive) return
        setBaked(m.BAKED)
        setBakedState(m.BAKED ? 'ready' : 'none')
      })
      .catch(() => alive && setBakedState('none'))
    return () => {
      alive = false
    }
  }, [])
  const [renderView, setRenderView] = useState<View>(DEFAULT_VIEW)
  useEffect(() => {
    if (renderView === view) return
    const t = window.setTimeout(() => setRenderView(view), 140)
    return () => window.clearTimeout(t)
  }, [view, renderView])
  const viewRef = useRef(view)
  viewRef.current = view
  const animRef = useRef<number | null>(null)
  const onUserDragRef = useRef(onUserDrag)
  onUserDragRef.current = onUserDrag

  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<{ moved: boolean; travel: number; captured: boolean }>({
    moved: false,
    travel: 0,
    captured: false,
  })
  const suppressClick = useRef(false)

  // Track the container size.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height })
    }
    update()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update)
      return () => window.removeEventListener('resize', update)
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Re-fit the camera when the screen size changes (rotation, first layout).
  useEffect(() => {
    setView((v) => ({ ...v }))
  }, [size, setView])

  useEffect(() => {
    onBearingChange?.(view.r)
  }, [view.r, onBearingChange])

  const stopAnim = () => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current)
    animRef.current = null
  }

  const animateTo = useCallback((target: View, duration = 350) => {
    stopAnim()
    const from = viewRef.current
    const to = clampView(target)
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || duration <= 0) {
      setView(to)
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      setView(lerpView(from, to, ease(t)))
      animRef.current = t < 1 ? requestAnimationFrame(step) : null
    }
    animRef.current = requestAnimationFrame(step)
  }, [])

  useEffect(() => stopAnim, [])

  useImperativeHandle(
    controllerRef,
    () => ({
      zoomBy: (delta) => {
        const v = viewRef.current
        animateTo({ ...v, s: v.s * 2 ** delta }, 250)
      },
      rotateBy: (deg) => {
        const v = viewRef.current
        animateTo({ ...v, r: v.r + deg }, 450)
      },
      resetNorth: () => animateTo({ ...viewRef.current, r: 0 }, 450),
      centerOn: (lng, lat, zoom) => {
        const [x, y] = project([lng, lat])
        const v = viewRef.current
        animateTo({
          ...v,
          x,
          y,
          s: typeof zoom === 'number' ? scaleForZoom(zoom) : v.s,
        })
      },
    }),
    [animateTo],
  )

  // Follow the user when asked.
  useEffect(() => {
    if (!userFix || !followUser) return
    const ll: LngLat = [userFix.longitude, userFix.latitude]
    if (!insideExtent(ll)) return
    const [x, y] = project(ll)
    animateTo({ ...viewRef.current, x, y })
  }, [userFix, followUser, animateTo])

  /* ----- gestures ----- */

  const localPoint = (e: { clientX: number; clientY: number }): Point => {
    const r = rootRef.current?.getBoundingClientRect()
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)]
  }

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    stopAnim()
    pointers.current.set(e.pointerId, localPoint(e))
    if (pointers.current.size === 1) {
      gesture.current = { moved: false, travel: 0, captured: false }
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const next = localPoint(e)
    const { w, h } = sizeRef.current
    const g = gesture.current

    if (pointers.current.size >= 2) {
      const ids = [...pointers.current.keys()].slice(0, 2)
      const other = ids[0] === e.pointerId ? ids[1] : ids[0]
      const o = pointers.current.get(other)
      if (!o) return
      const midPrev: Point = [(prev[0] + o[0]) / 2, (prev[1] + o[1]) / 2]
      const mid: Point = [(next[0] + o[0]) / 2, (next[1] + o[1]) / 2]
      const dPrev = Math.hypot(prev[0] - o[0], prev[1] - o[1]) || 1
      const d = Math.hypot(next[0] - o[0], next[1] - o[1]) || 1
      const aPrev = Math.atan2(prev[1] - o[1], prev[0] - o[0])
      const a = Math.atan2(next[1] - o[1], next[0] - o[0])
      let da = ((a - aPrev) * 180) / Math.PI
      if (da > 180) da -= 360
      if (da < -180) da += 360
      setView((v) =>
        transformAround(panBy(v, mid[0] - midPrev[0], mid[1] - midPrev[1]), mid, d / dPrev, -da, w, h),
      )
      if (!g.moved) {
        g.moved = true
        onUserDragRef.current()
      }
    } else {
      const dx = next[0] - prev[0]
      const dy = next[1] - prev[1]
      g.travel += Math.hypot(dx, dy)
      if (!g.moved && g.travel < TAP_SLOP) {
        // Not a drag yet: let taps reach markers as normal clicks.
        return
      }
      if (!g.moved) {
        g.moved = true
        onUserDragRef.current()
      }
      setView((v) => panBy(v, dx, dy))
    }
    if (!g.captured) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      g.captured = true
    }
    pointers.current.set(e.pointerId, next)
  }

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0 && gesture.current.moved) {
      suppressClick.current = true
      window.setTimeout(() => {
        suppressClick.current = false
      }, 0)
    }
  }

  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const anchor: Point = [e.clientX - r.left, e.clientY - r.top]
      const { w, h } = sizeRef.current
      stopAnim()
      onUserDragRef.current()
      if (e.shiftKey) {
        setView((v) => transformAround(v, anchor, 1, e.deltaY * 0.2, w, h))
      } else {
        setView((v) => transformAround(v, anchor, Math.exp(-e.deltaY * 0.0015), 0, w, h))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    const anchor = localPoint(e)
    const { w, h } = sizeRef.current
    const v = viewRef.current
    animateTo(transformAround(v, anchor, 2, 0, w, h), 250)
  }

  /* ----- derived overlays ----- */

  const placeViews: PlaceView[] = useMemo(
    () =>
      places.map((place) => {
        const ll: LngLat = [place.longitude, place.latitude]
        const far = !insideExtent(ll)
        return {
          place,
          world: far ? edgePoint(ll) : project(ll),
          far,
          km: far ? Math.round(distanceM(ORIGIN, ll) / 1000) : 0,
        }
      }),
    [places],
  )

  const nearWorld = useMemo(
    () => placeViews.filter((p) => !p.far).map((p) => p.world),
    [placeViews],
  )
  const trailPath = useMemo(() => {
    const loop = buildAdventureTrail(nearWorld)
    return loop.length >= 2 ? smoothPath(loop.slice(0, loop.length > 2 ? -1 : undefined), loop.length > 2) : ''
  }, [nearWorld])

  const { w, h } = size
  // The heavy SVG is re-rasterised only when the camera settles; during a
  // gesture/animation it is moved as one GPU layer (CSS transform), and an
  // oversized canvas hides the edges while panning.
  const rv = renderView
  const padX = Math.round(w / 2)
  const padY = Math.round(h / 2)
  const W2 = w + padX * 2
  const H2 = h + padY * 2
  const liveTransform = (() => {
    if (rv === view) return undefined
    const a = (-view.r * Math.PI) / 180
    const dx = (rv.x - view.x) * view.s
    const dy = (rv.y - view.y) * view.s
    const tx = dx * Math.cos(a) - dy * Math.sin(a)
    const ty = dx * Math.sin(a) + dy * Math.cos(a)
    return `translate(${tx}px, ${ty}px) rotate(${rv.r - view.r}deg) scale(${view.s / rv.s})`
  })()
  const userWorld = userFix ? project([userFix.longitude, userFix.latitude]) : null
  const userScreen = userWorld ? worldToScreen(userWorld, view, w, h) : null

  const visible = (p: Point, margin = 80) =>
    p[0] > -margin && p[0] < w + margin && p[1] > -margin && p[1] < h + margin

  return (
    <div
      ref={rootRef}
      className="kym"
      role="application"
      aria-roledescription="карта"
      aria-label="Детская карта Якутска. Перетаскивай пальцем, крути двумя пальцами."
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      <svg
        className="kym-svg"
        width={W2}
        height={H2}
        aria-hidden="true"
        style={{ left: -padX, top: -padY, transform: liveTransform }}
      >
        <g transform={svgTransform(rv, W2, H2)}>
          {baked ? (
            <>
              <BakedBackground />
              <BakedFills map={baked} />
              <BakedBuildings map={baked} view={rv} w={W2} h={H2} />
              <BakedLines map={baked} bucket={scaleBucket(rv.s)} />
            </>
          ) : bakedState === 'none' ? (
            <StaticLayer />
          ) : (
            <BakedBackground />
          )}
          {trailPath ? (
            <g>
              <path d={trailPath} fill="none" stroke="#FFFFFF" strokeWidth={8 / rv.s} strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.9" />
              <path
                d={trailPath}
                fill="none"
                stroke="#12C33A"
                strokeWidth={4 / rv.s}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${10 / rv.s} ${9 / rv.s}`}
              />
            </g>
          ) : null}
          {userWorld && userFix ? (
            <circle
              cx={userWorld[0]}
              cy={userWorld[1]}
              r={Math.max(24, userFix.accuracyM)}
              fill="#7ED0FF"
              fillOpacity="0.28"
              stroke="#4AA3FF"
              strokeWidth={3 / rv.s}
            />
          ) : null}
        </g>
      </svg>

      <div className="kym-labels" aria-hidden="true">
        {placeLabels(view, w, h, baked).map((label) => {
          const p = label.p
          return (
            <span
              key={label.id}
              className={`kym-label kym-label--${label.kind}`}
              style={{ transform: `translate(${p[0]}px, ${p[1]}px) translate(-50%, -50%)` }}
            >
              {label.text}
            </span>
          )
        })}
      </div>

      {baked && baked.labels.length > 1 ? (
        <span className="kym-attrib" aria-hidden="true">
          © OpenStreetMap
        </span>
      ) : null}

      <div className="kym-markers">
        {placeViews.map(({ place, world, far, km }) => {
          const p = worldToScreen(world, view, w, h)
          if (!visible(p)) return null
          const active = place.placeId === selectedId
          return (
            <button
              key={place.placeId}
              type="button"
              className={['kym-marker', active ? 'is-active' : '', far ? 'is-far' : '']
                .filter(Boolean)
                .join(' ')}
              style={{
                transform: `translate(${p[0] - MARKER_W / 2}px, ${p[1] - MARKER_ANCHOR_Y}px)`,
              }}
              aria-label={far ? `${place.title}, ${km} км от центра` : place.title}
              data-place-id={place.placeId}
              onClick={() => onMarkerClick(place.placeId)}
            >
              <img
                src={markerIconFor(place.placeId, place.category)}
                alt=""
                width={MARKER_W}
                height={MARKER_H}
                draggable={false}
              />
              {far ? <span className="kym-marker__far">{km} км →</span> : null}
            </button>
          )
        })}
        {userScreen && visible(userScreen) ? (
          <img
            className="kym-user"
            src={USER_MARKER_ICON}
            alt="Ты здесь"
            width={46}
            height={57}
            draggable={false}
            style={{ transform: `translate(${userScreen[0] - 23}px, ${userScreen[1] - 55}px)` }}
          />
        ) : null}
      </div>
    </div>
  )
}
