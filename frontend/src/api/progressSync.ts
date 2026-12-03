import { STORAGE_BACKUP_KEY, STORAGE_KEY } from '../game/storage'
import type { GameState } from '../game/types'
import { ApiError, apiRequest, isApiEnabled } from './client'

/**
 * Cloud backup of the game progress (per anonymous device).
 * - restoreProgressIfEmpty(): on a fresh install, pulls the server copy
 *   into localStorage before the game boots.
 * - scheduleProgressBackup(): throttled upload (at most every 10 s).
 */
const VERSION_KEY = 'ulybka.api.progressVersion.v1'
export const PENDING_RESTORE_KEY = 'ulybka.api.pendingRestore.v1'

/** Applies a restore chosen in settings (written just before reload). */
export function applyPendingRestore(): boolean {
  try {
    const pending = localStorage.getItem(PENDING_RESTORE_KEY)
    if (!pending) return false
    localStorage.setItem(STORAGE_KEY, pending)
    localStorage.removeItem(STORAGE_BACKUP_KEY)
    localStorage.removeItem(PENDING_RESTORE_KEY)
    return true
  } catch {
    return false
  }
}
const BACKUP_DEBOUNCE_MS = 10_000

function readVersion(): number {
  const n = Number(localStorage.getItem(VERSION_KEY) ?? 0)
  return Number.isFinite(n) ? n : 0
}

function writeVersion(v: number) {
  try {
    localStorage.setItem(VERSION_KEY, String(v))
  } catch {
    /* ignore */
  }
}

export async function restoreProgressIfEmpty(timeoutMs = 3000): Promise<boolean> {
  if (!isApiEnabled()) return false
  try {
    if (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_BACKUP_KEY)) return false
  } catch {
    return false
  }
  const attempt = apiRequest<{ version: number; state: GameState }>('/v1/progress', { auth: true })
    .then((res) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(res.state))
      writeVersion(res.version)
      return true
    })
    .catch(() => false)
  const timeout = new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), timeoutMs))
  return Promise.race([attempt, timeout])
}

let timer: ReturnType<typeof setTimeout> | null = null
let latest: GameState | null = null

async function upload(state: GameState) {
  try {
    const res = await apiRequest<{ version: number }>('/v1/progress', {
      method: 'PUT',
      body: { baseVersion: readVersion(), state },
      auth: true,
    })
    writeVersion(res.version)
  } catch (error) {
    // This device is the source of truth for its own progress: overwrite.
    if (error instanceof ApiError && error.status === 409) {
      const res = await apiRequest<{ version: number }>('/v1/progress?force=1', {
        method: 'PUT',
        body: { baseVersion: readVersion(), state },
        auth: true,
      }).catch(() => null)
      if (res) writeVersion(res.version)
    }
  }
}

export function scheduleProgressBackup(state: GameState) {
  if (!isApiEnabled()) return
  latest = state
  // Throttle (not debounce): frequent state changes must not postpone forever.
  if (timer !== null) return
  timer = setTimeout(() => {
    timer = null
    if (latest) void upload(latest)
  }, BACKUP_DEBOUNCE_MS)
}

export function flushProgressBackup() {
  if (!isApiEnabled() || !latest) return
  if (timer !== null) clearTimeout(timer)
  timer = null
  void upload(latest)
}
