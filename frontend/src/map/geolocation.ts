import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import type { GeoErrorKind, UserFix } from './types'

const WEAK_ACCURACY_M = 250

export type WatchHandle = {
  stop: () => void
}

function mapBrowserError(err: GeolocationPositionError): GeoErrorKind {
  if (err.code === err.PERMISSION_DENIED) return 'denied'
  if (err.code === err.TIMEOUT) return 'timeout'
  return 'unavailable'
}

function toFix(coords: {
  longitude: number
  latitude: number
  accuracy: number
}): UserFix {
  return {
    longitude: coords.longitude,
    latitude: coords.latitude,
    accuracyM: coords.accuracy,
    at: Date.now(),
  }
}

export async function requestForegroundFix(): Promise<
  | { ok: true; fix: UserFix; weak: boolean }
  | { ok: false; kind: GeoErrorKind; message: string }
> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await Geolocation.requestPermissions()
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        return {
          ok: false,
          kind: 'denied',
          message: 'Геолокация запрещена. Разрешите доступ в настройках.',
        }
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
      })
      const fix = toFix(pos.coords)
      return {
        ok: true,
        fix,
        weak: fix.accuracyM > WEAK_ACCURACY_M,
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      if (/denied|permission/i.test(msg)) {
        return {
          ok: false,
          kind: 'denied',
          message: 'Геолокация запрещена. Разрешите доступ в настройках.',
        }
      }
      if (/timeout/i.test(msg)) {
        return {
          ok: false,
          kind: 'timeout',
          message: 'Не удалось определить местоположение вовремя.',
        }
      }
      return {
        ok: false,
        kind: 'unavailable',
        message: 'Геолокация недоступна на этом устройстве.',
      }
    }
  }

  if (!('geolocation' in navigator)) {
    return {
      ok: false,
      kind: 'unsupported',
      message: 'Браузер не поддерживает геолокацию.',
    }
  }

  try {
    const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      })
    })
    const fix = toFix(pos.coords)
    return { ok: true, fix, weak: fix.accuracyM > WEAK_ACCURACY_M }
  } catch (error) {
    const kind =
      error && typeof error === 'object' && 'code' in error
        ? mapBrowserError(error as GeolocationPositionError)
        : 'unavailable'
    const messages: Record<GeoErrorKind, string> = {
      denied: 'Геолокация запрещена. Разрешите доступ в настройках браузера.',
      unavailable: 'Геолокация выключена или недоступна.',
      timeout: 'Не удалось определить местоположение вовремя.',
      weak: 'Слабый сигнал GPS.',
      unsupported: 'Браузер не поддерживает геолокацию.',
    }
    return { ok: false, kind, message: messages[kind] }
  }
}

/**
 * Starts at most one watch. Caller must stop on tab exit / background.
 * Late callbacks after stop() are ignored via the closed flag.
 */
export function startLocationWatch(
  onFix: (fix: UserFix, weak: boolean) => void,
  onError: (kind: GeoErrorKind, message: string) => void,
): WatchHandle {
  let closed = false
  let watchId: string | number | null = null
  let removeAppListener: (() => void) | null = null
  let paused = false

  const emit = (fix: UserFix) => {
    if (closed || paused) return
    onFix(fix, fix.accuracyM > WEAK_ACCURACY_M)
  }

  const fail = (kind: GeoErrorKind, message: string) => {
    if (closed || paused) return
    onError(kind, message)
  }

  const startNative = async () => {
    try {
      watchId = await Geolocation.watchPosition(
        { enableHighAccuracy: true },
        (pos, err) => {
          if (closed) return
          if (err || !pos) {
            fail('unavailable', 'Не удалось обновить геолокацию.')
            return
          }
          emit(toFix(pos.coords))
        },
      )
    } catch {
      fail('unavailable', 'Не удалось запустить отслеживание.')
    }
  }

  const startWeb = () => {
    if (!('geolocation' in navigator)) {
      fail('unsupported', 'Браузер не поддерживает геолокацию.')
      return
    }
    watchId = navigator.geolocation.watchPosition(
      (pos) => emit(toFix(pos.coords)),
      (err) => {
        const kind = mapBrowserError(err)
        fail(
          kind,
          kind === 'denied'
            ? 'Геолокация запрещена.'
            : 'Не удалось обновить геолокацию.',
        )
      },
      { enableHighAccuracy: true, maximumAge: 2000 },
    )
  }

  if (Capacitor.isNativePlatform()) {
    void startNative()
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (closed) return
      paused = !isActive
    }).then((handle) => {
      removeAppListener = () => {
        void handle.remove()
      }
    })
  } else {
    startWeb()
    const onVis = () => {
      if (closed) return
      paused = document.visibilityState !== 'visible'
    }
    document.addEventListener('visibilitychange', onVis)
    removeAppListener = () => {
      document.removeEventListener('visibilitychange', onVis)
    }
  }

  return {
    stop: () => {
      if (closed) return
      closed = true
      removeAppListener?.()
      removeAppListener = null
      if (watchId === null) return
      if (Capacitor.isNativePlatform() && typeof watchId === 'string') {
        void Geolocation.clearWatch({ id: watchId })
      } else if (typeof watchId === 'number') {
        navigator.geolocation.clearWatch(watchId)
      }
      watchId = null
    },
  }
}
