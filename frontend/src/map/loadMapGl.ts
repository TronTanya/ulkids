import { load } from '@2gis/mapgl'

type MapglApi = Awaited<ReturnType<typeof load>>

const MAPGL_SCRIPT_URL = 'https://mapgl.2gis.com/api/js'
/** CDN often hangs instead of failing on blocked networks. */
const LOAD_TIMEOUT_MS = 6_000

function formatScriptError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  // @2gis/mapgl rejects script `error` events (not Error instances).
  if (
    error &&
    typeof error === 'object' &&
    'type' in error &&
    (error as { type?: string }).type === 'error'
  ) {
    return (
      'Нет доступа к серверам карты 2GIS (mapgl.2gis.com). ' +
      'Ключ уже подключён — смените сеть/VPN или откройте приложение в обычном браузере.'
    )
  }
  return 'Неизвестная ошибка'
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(
        new Error(
          `${label} Не ответили за ${Math.round(ms / 1000)} с — сеть блокирует mapgl.2gis.com.`,
        ),
      )
    }, ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/**
 * Load MapGL with timeout + clearer network failure messages.
 */
export async function loadMapGl(): Promise<MapglApi> {
  const existing = (globalThis as { mapgl?: MapglApi }).mapgl
  if (existing?.Map) return existing

  try {
    return await withTimeout(
      load(MAPGL_SCRIPT_URL),
      LOAD_TIMEOUT_MS,
      'Серверы карты 2GIS.',
    )
  } catch (error) {
    throw new Error(formatScriptError(error))
  }
}
