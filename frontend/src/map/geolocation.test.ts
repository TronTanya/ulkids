import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestForegroundFix } from './geolocation'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('geolocation mocks', () => {
  it('returns unsupported when browser API missing', async () => {
    vi.stubGlobal('navigator', {})
    // Capacitor path skipped in web env without native flag.
    const result = await requestForegroundFix()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.kind).toBe('unsupported')
  })

  it('maps permission denied from browser geolocation', async () => {
    const err = {
      code: 1,
      PERMISSION_DENIED: 1,
      TIMEOUT: 3,
      POSITION_UNAVAILABLE: 2,
      message: 'denied',
    }
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _ok: PositionCallback,
          fail: PositionErrorCallback,
        ) => {
          fail(err as GeolocationPositionError)
        },
      },
    })
    const result = await requestForegroundFix()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.kind).toBe('denied')
  })

  it('returns a fix when browser geolocation succeeds', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (ok: PositionCallback) => {
          ok({
            coords: {
              longitude: 129.73,
              latitude: 62.03,
              accuracy: 12,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON() {
                return this
              },
            },
            timestamp: Date.now(),
            toJSON() {
              return this
            },
          } as GeolocationPosition)
        },
      },
    })
    const result = await requestForegroundFix()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.fix.longitude).toBeCloseTo(129.73)
    expect(result.weak).toBe(false)
  })
})
