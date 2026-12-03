import { loadGameState, saveGameState, type LoadGameResult, type SaveGameResult } from './storage'
import { advanceGameTime } from './timeTick'
import type { GameState } from './types'

const DEFAULT_DEBOUNCE_MS = 600

type SavedListener = (state: GameState) => void
let savedListener: SavedListener | null = null

/** Bootstrap hook: called after each successful local save (cloud backup). */
export function setGameSavedListener(listener: SavedListener | null) {
  savedListener = listener
}

/**
 * Debounced LocalStorage writer.
 * Flushes immediately on background / unmount to avoid progress loss.
 */
export function createDebouncedSaver(debounceMs = DEFAULT_DEBOUNCE_MS) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: GameState | null = null
  let lastError: string | null = null

  const flush = (): SaveGameResult => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    if (!pending) return { ok: true }
    const saved = pending
    const result = saveGameState(saved)
    pending = null
    if (result.ok) {
      try {
        savedListener?.(saved)
      } catch {
        /* backup is best-effort */
      }
    }
    lastError = result.ok ? null : (result.error ?? 'save_failed')
    return result
  }

  return {
    schedule(state: GameState) {
      pending = state
      if (timer !== null) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        flush()
      }, debounceMs)
    },
    flush,
    cancel() {
      if (timer !== null) clearTimeout(timer)
      timer = null
      pending = null
    },
    getLastError: () => lastError,
  }
}

export function bootstrapGameState(now = Date.now()): LoadGameResult {
  const loaded = loadGameState(now)
  return {
    ...loaded,
    state: advanceGameTime(loaded.state, now),
  }
}
