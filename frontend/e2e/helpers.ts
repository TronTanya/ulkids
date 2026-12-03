import type { Page } from '@playwright/test'

/** Clear app prefs so first-run / onboarding paths are deterministic. */
export async function resetClientStorage(page: Page) {
  await page.goto('/')
  await page.evaluate(() => {
    try {
      localStorage.clear()
    } catch {
      /* ignore */
    }
  })
  await page.reload()
}

/** Skip onboarding overlay if shown. */
export async function skipOnboardingIfPresent(page: Page) {
  const skip = page.getByRole('button', { name: 'Пропустить' })
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
  }
}

/** Mock geolocation permission + fix (Yakutsk). */
export async function mockGeolocation(page: Page) {
  await page.addInitScript(() => {
    const fix = {
      coords: {
        latitude: 62.03,
        longitude: 129.73,
        accuracy: 15,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    }
    // @ts-expect-error test stub
    navigator.geolocation = {
      getCurrentPosition: (ok: PositionCallback) => {
        ok(fix as GeolocationPosition)
      },
      watchPosition: (ok: PositionCallback) => {
        ok(fix as GeolocationPosition)
        return 1
      },
      clearWatch: () => undefined,
    }
  })
}

/** Force list-mode map path: no WebGL / missing key already handled in app. */
export async function stubMapApis(page: Page) {
  await page.addInitScript(() => {
    // Avoid hanging on MapGL CDN.
    // @ts-expect-error test stub
    window.WebGLRenderingContext = undefined
    HTMLCanvasElement.prototype.getContext = function getContext() {
      return null
    } as typeof HTMLCanvasElement.prototype.getContext
  })
}
