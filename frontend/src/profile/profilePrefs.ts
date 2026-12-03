const NAME_KEY = 'ulybka.profile.name'
const DEFAULT_NAME = 'Алина'

export const PLAYER_SUBTITLE = 'Школьник · 14 лет'
export const NAME_MIN = 1
export const NAME_MAX = 24

export function loadPlayerName(): string {
  try {
    const raw = localStorage.getItem(NAME_KEY)
    if (raw === null) return DEFAULT_NAME
    const trimmed = raw.trim()
    if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) return DEFAULT_NAME
    return trimmed
  } catch {
    return DEFAULT_NAME
  }
}

export function savePlayerName(name: string): boolean {
  const trimmed = name.trim()
  if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) return false
  try {
    localStorage.setItem(NAME_KEY, trimmed)
    return true
  } catch {
    return false
  }
}
