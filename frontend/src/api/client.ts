/**
 * HTTP client for the Ulybka backend (../backend).
 * Enabled only when VITE_API_URL is set; otherwise the app runs fully
 * offline on local services, exactly as before.
 */

const DEVICE_KEY = 'ulybka.api.device.v1'
const TIMEOUT_MS = 8000

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body: unknown) {
    super(`API ${status}`)
    this.status = status
    this.body = body
  }
}

export function getApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL ?? '').trim()
  return raw.replace(/\/+$/, '')
}

export function isApiEnabled(): boolean {
  return getApiBase().length > 0
}

type DeviceCredentials = { deviceId: string; token: string }

let pendingDevice: Promise<DeviceCredentials> | null = null

function readDevice(): DeviceCredentials | null {
  try {
    const raw = localStorage.getItem(DEVICE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<DeviceCredentials>
    return typeof parsed.deviceId === 'string' && typeof parsed.token === 'string'
      ? { deviceId: parsed.deviceId, token: parsed.token }
      : null
  } catch {
    return null
  }
}

async function rawFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(`${getApiBase()}${path}`, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
}

/** Anonymous device registration (no names, no personal data). */
export async function ensureDevice(): Promise<DeviceCredentials> {
  const existing = readDevice()
  if (existing) return existing
  if (!pendingDevice) {
    pendingDevice = (async () => {
      const res = await rawFetch('/v1/devices', { method: 'POST' })
      if (!res.ok) throw new ApiError(res.status, null)
      const creds = (await res.json()) as DeviceCredentials
      try {
        localStorage.setItem(DEVICE_KEY, JSON.stringify(creds))
      } catch {
        /* keep in memory for this session */
      }
      return creds
    })().finally(() => {
      pendingDevice = null
    })
  }
  return pendingDevice
}

export function forgetDevice() {
  try {
    localStorage.removeItem(DEVICE_KEY)
  } catch {
    /* ignore */
  }
}

/** JSON request; `auth` adds the device token (re-registers once on 401). */
export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const send = async () => {
    const headers: Record<string, string> = {}
    if (options.body !== undefined) headers['content-type'] = 'application/json'
    if (options.auth) {
      const { token } = await ensureDevice()
      headers.authorization = `Bearer ${token}`
    }
    return rawFetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  }
  let res = await send()
  if (res.status === 401 && options.auth) {
    // Server database was reset or token is stale: register again once.
    forgetDevice()
    res = await send()
  }
  const text = await res.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!res.ok) throw new ApiError(res.status, body)
  return body as T
}

/** Recovery code = the device token; lets a child move progress to a new phone. */
export async function getRecoveryCode(): Promise<string> {
  return (await ensureDevice()).token
}

/**
 * Switch this install to another device identity (from a recovery code).
 * Returns the server progress for it so the caller can restore the game.
 */
export async function adoptRecoveryCode(code: string): Promise<{ version: number; state: unknown }> {
  const token = code.trim()
  const dot = token.lastIndexOf('.')
  if (dot <= 0) throw new ApiError(400, { error: 'bad_code' })
  const res = await rawFetch('/v1/progress', { headers: { authorization: `Bearer ${token}` } })
  const text = await res.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!res.ok) throw new ApiError(res.status, body)
  localStorage.setItem(DEVICE_KEY, JSON.stringify({ deviceId: token.slice(0, dot), token }))
  return body as { version: number; state: unknown }
}
