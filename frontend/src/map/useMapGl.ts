import { Clusterer } from '@2gis/mapgl-clusterer'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CAMERA_YAKUTSK,
  CLUSTER_DISABLE_ZOOM,
  CLUSTER_HOVER_SIZE,
  CLUSTER_MARKER_ICON,
  CLUSTER_SIZE,
  MARKER_ANCHOR,
  MARKER_HOVER_ANCHOR,
  MARKER_HOVER_SIZE,
  MARKER_SIZE,
  USER_MARKER_ANCHOR,
  USER_MARKER_ICON,
  USER_MARKER_SIZE,
  YAKUTSK_BOUNDS,
  YAKUTSK_MIN_ZOOM,
  getMapKey,
  getMapStyleId,
  type CameraPreset,
} from './config'
import { assessMapCapabilities, mapErrorMessage } from './capabilities'
import { loadMapGl } from './loadMapGl'
import { markerIconFor } from './markers'
import { toLngLat } from './catalog'
import { buildAdventureTrail } from './trail'
import type { MapErrorKind, MapPlace, UserFix } from './types'

type MapglApi = Awaited<ReturnType<typeof loadMapGl>>
type MapInstance = InstanceType<MapglApi['Map']>
type MarkerInstance = InstanceType<MapglApi['Marker']>
type CircleInstance = InstanceType<MapglApi['Circle']>
type GeoJsonSourceInstance = InstanceType<MapglApi['GeoJsonSource']>

/** Kid-style camera: slight 3D tilt so the city looks like a toy board. */
export const KIDS_PITCH = 38
const KIDS_TRAIL_LAYER = 'kids-adventure-trail'

export { buildAdventureTrail }

export type MapStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string; errorKind?: MapErrorKind }

type UseMapGlOptions = {
  places: MapPlace[]
  userFix: UserFix | null
  followUser: boolean
  onMarkerClick: (placeId: string) => void
  onUserDrag: () => void
  retryToken: number
  /** 2GIS is an optional layer: nothing is loaded until it is enabled. */
  enabled?: boolean
}

export function useMapGl({
  places,
  userFix,
  followUser,
  onMarkerClick,
  onUserDrag,
  retryToken,
  enabled = true,
}: UseMapGlOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapInstance | null>(null)
  const mapglRef = useRef<MapglApi | null>(null)
  const clustererRef = useRef<Clusterer | null>(null)
  const userMarkerRef = useRef<MarkerInstance | null>(null)
  const accuracyRef = useRef<CircleInstance | null>(null)
  const trailSourceRef = useRef<GeoJsonSourceInstance | null>(null)
  const haloRefs = useRef<CircleInstance[]>([])
  const onMarkerClickRef = useRef(onMarkerClick)
  const onUserDragRef = useRef(onUserDrag)
  onMarkerClickRef.current = onMarkerClick
  onUserDragRef.current = onUserDrag

  const [status, setStatus] = useState<MapStatus>({ kind: 'loading' })
  const [rotation, setRotationState] = useState(0)

  useEffect(() => {
    let cancelled = false
    let map: MapInstance | null = null
    let clusterer: Clusterer | null = null
    let removeDrag: (() => void) | undefined
    let removeRotation: (() => void) | undefined

    const boot = async () => {
      if (!enabled) {
        setStatus({ kind: 'idle' })
        return
      }
      setStatus({ kind: 'loading' })
      const caps = assessMapCapabilities()
      if (!caps.hasKey) {
        setStatus({
          kind: 'error',
          errorKind: 'missing_key',
          message: mapErrorMessage('missing_key'),
        })
        return
      }
      if (!caps.hasWebGl) {
        setStatus({
          kind: 'error',
          errorKind: 'no_webgl',
          message: mapErrorMessage('no_webgl'),
        })
        return
      }
      if (!caps.online) {
        setStatus({
          kind: 'error',
          errorKind: 'offline',
          message: mapErrorMessage('offline'),
        })
        return
      }

      let container: HTMLDivElement | null = containerRef.current
      for (let i = 0; i < 30 && !container; i += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 32))
        if (cancelled) return
        container = containerRef.current
      }
      if (!container) {
        setStatus({
          kind: 'error',
          errorKind: 'container',
          message: mapErrorMessage('container'),
        })
        return
      }

      try {
        const api = await loadMapGl()
        if (cancelled || !containerRef.current) return
        container = containerRef.current
        mapglRef.current = api

        const key = getMapKey()
        const styleId = getMapStyleId()
        map = new api.Map(container, {
          key,
          center: CAMERA_YAKUTSK.center,
          zoom: CAMERA_YAKUTSK.zoom,
          minZoom: YAKUTSK_MIN_ZOOM,
          maxZoom: 18,
          maxBounds: YAKUTSK_BOUNDS,
          lang: 'ru',
          // Kids UI: our own round +/− buttons, no traffic/floor/scale widgets.
          zoomControl: false,
          trafficControl: false,
          floorControl: false,
          scaleControl: false,
          // 2GIS terms require the logo/copyright; keep it small in the corner.
          copyright: 'bottomLeft',
          // Two-finger twist rotates the map; tilt gives a toy-board 3D look.
          pitch: KIDS_PITCH,
          maxPitch: 55,
          rotation: 0,
          defaultBackgroundColor: '#e4fae6',
          ...(styleId ? { style: styleId } : {}),
        })
        mapRef.current = map

        // MapGL sizes from the container; force a layout pass after mount.
        requestAnimationFrame(() => {
          if (cancelled || !map) return
          try {
            window.dispatchEvent(new Event('resize'))
          } catch {
            /* ignore */
          }
        })

        clusterer = new Clusterer(map, {
          radius: 72,
          disableClusteringAtZoom: CLUSTER_DISABLE_ZOOM,
          clusterStyle: (count) => ({
            icon: CLUSTER_MARKER_ICON,
            hoverIcon: CLUSTER_MARKER_ICON,
            size: CLUSTER_SIZE,
            hoverSize: CLUSTER_HOVER_SIZE,
            labelText: String(count),
            labelColor: '#ffffff',
            labelFontSize: 18,
          }),
        })
        clustererRef.current = clusterer

        clusterer.on('click', (event) => {
          if (event.target.type === 'cluster') {
            const currentZoom = map?.getZoom() ?? CAMERA_YAKUTSK.zoom
            map?.setCenter(event.lngLat)
            map?.setZoom(Math.min(currentZoom + 2, 16))
            return
          }
          const placeId = event.target.data.userData?.placeId as
            | string
            | undefined
          if (placeId) onMarkerClickRef.current(placeId)
        })

        const onMove = () => onUserDragRef.current()
        map.on('movestart', onMove)
        map.on('zoomstart', onMove)
        removeDrag = () => {
          map?.off('movestart', onMove)
          map?.off('zoomstart', onMove)
        }

        const onRotate = () => {
          if (!map) return
          setRotationState(map.getRotation())
        }
        map.on('rotation', onRotate)
        map.on('rotationend', onRotate)
        removeRotation = () => {
          map?.off('rotation', onRotate)
          map?.off('rotationend', onRotate)
        }

        // Dashed yellow-green "adventure trail" layer for our GeoJSON source.
        const addTrailLayer = () => {
          try {
            map?.addLayer({
              id: KIDS_TRAIL_LAYER,
              type: 'dashedLine',
              filter: [
                'match',
                ['sourceAttr', 'kind'],
                ['kids-trail'],
                true,
                false,
              ],
              style: {
                color: '#12C33A',
                width: 7,
                dashLength: 12,
                gapLength: 9,
                gapColor: '#FFE45C',
              },
            })
          } catch {
            /* style may not support custom layers — map still works */
          }
        }
        map.on('styleload', addTrailLayer)

        if (!cancelled) setStatus({ kind: 'ready' })
      } catch (error) {
        if (cancelled) return
        const detail =
          error instanceof Error ? error.message : 'Неизвестная ошибка'
        const offlineHint =
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'load_failed'
        setStatus({
          kind: 'error',
          errorKind: offlineHint,
          message: mapErrorMessage(offlineHint, detail),
        })
      }
    }

    void boot()

    return () => {
      cancelled = true
      removeDrag?.()
      removeRotation?.()
      trailSourceRef.current?.destroy()
      trailSourceRef.current = null
      haloRefs.current.forEach((halo) => halo.destroy())
      haloRefs.current = []
      userMarkerRef.current?.destroy()
      userMarkerRef.current = null
      accuracyRef.current?.destroy()
      accuracyRef.current = null
      clusterer?.destroy()
      clustererRef.current = null
      map?.destroy()
      mapRef.current = null
      mapglRef.current = null
    }
  }, [retryToken, enabled])

  // Sync terminal markers when places change
  useEffect(() => {
    const clusterer = clustererRef.current
    if (!clusterer || status.kind !== 'ready') return
    clusterer.load(
      places.map((place) => {
        const icon = markerIconFor(place.placeId, place.category)
        return {
          type: 'webgl' as const,
          coordinates: toLngLat(place),
          icon,
          hoverIcon: icon,
          size: MARKER_SIZE,
          hoverSize: MARKER_HOVER_SIZE,
          anchor: MARKER_ANCHOR,
          hoverAnchor: MARKER_HOVER_ANCHOR,
          userData: { placeId: place.placeId },
        }
      }),
    )
  }, [places, status.kind])

  // Kid decorations: sunny halos under places + dashed adventure trail.
  useEffect(() => {
    const map = mapRef.current
    const api = mapglRef.current
    if (!map || !api || status.kind !== 'ready') return
    haloRefs.current.forEach((halo) => halo.destroy())
    haloRefs.current = []
    trailSourceRef.current?.destroy()
    trailSourceRef.current = null
    try {
      const points = places.map((place) => toLngLat(place))
      haloRefs.current = points.map(
        (coordinates) =>
          new api.Circle(map, {
            coordinates,
            radius: 90,
            color: '#FFE45C55',
            strokeWidth: 3,
            strokeColor: '#FFFFFFCC',
            zIndex: 1,
          }),
      )
      const trail = buildAdventureTrail(points)
      if (trail.length >= 2) {
        trailSourceRef.current = new api.GeoJsonSource(map, {
          data: {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: trail },
              },
            ],
          },
          attributes: { kind: 'kids-trail' },
        })
      }
    } catch {
      /* decorations are optional */
    }
  }, [places, status.kind])

  // User marker + accuracy circle
  useEffect(() => {
    const map = mapRef.current
    const api = mapglRef.current
    if (!map || !api || status.kind !== 'ready') return

    if (!userFix) {
      userMarkerRef.current?.destroy()
      userMarkerRef.current = null
      accuracyRef.current?.destroy()
      accuracyRef.current = null
      return
    }

    const coords: [number, number] = [userFix.longitude, userFix.latitude]

    if (!userMarkerRef.current) {
      userMarkerRef.current = new api.Marker(map, {
        coordinates: coords,
        icon: USER_MARKER_ICON,
        size: USER_MARKER_SIZE,
        anchor: USER_MARKER_ANCHOR,
        zIndex: 10,
      })
    } else {
      userMarkerRef.current.setCoordinates(coords)
    }

    accuracyRef.current?.destroy()
    accuracyRef.current = new api.Circle(map, {
      coordinates: coords,
      radius: Math.max(24, userFix.accuracyM),
      color: '#7ED0FF44',
      strokeWidth: 3,
      strokeColor: '#4AA3FF',
    })

    if (followUser) {
      map.setCenter(coords)
    }
  }, [userFix, followUser, status.kind])

  const flyTo = (preset: CameraPreset) => {
    const map = mapRef.current
    if (!map) return
    map.setCenter(preset.center)
    map.setZoom(preset.zoom)
  }

  const centerOn = (lng: number, lat: number, zoom?: number) => {
    const map = mapRef.current
    if (!map) return
    map.setCenter([lng, lat])
    if (typeof zoom === 'number') map.setZoom(zoom)
  }

  const zoomBy = useCallback((delta: number) => {
    const map = mapRef.current
    if (!map) return
    map.setZoom(map.getZoom() + delta, { duration: 250 })
  }, [])

  const rotateBy = useCallback((delta: number) => {
    const map = mapRef.current
    if (!map) return
    map.setRotation(map.getRotation() + delta, { duration: 500 })
  }, [])

  const resetNorth = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    map.setRotation(0, { duration: 500 })
    map.setPitch(KIDS_PITCH, { duration: 500 })
  }, [])

  return {
    containerRef,
    status,
    flyTo,
    centerOn,
    zoomBy,
    rotation,
    rotateBy,
    resetNorth,
  }
}
