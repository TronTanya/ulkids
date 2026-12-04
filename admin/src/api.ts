import type { AdminStats } from './types'
import { buildDemoStats } from './demo'

/** sessionStorage — пароль сессии не переживает закрытие вкладки на общем ПК. */
const TOKEN_KEY = 'ulybka.admin.token.v1'

export function getApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL ?? '').trim()
  return raw ? raw.replace(/\/+$/, '') : '/api'
}

export function loadToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveToken(token: string) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export type FetchStatsResult =
  | { ok: true; stats: AdminStats; source: 'live' | 'demo' }
  | { ok: false; error: string }

export async function fetchStats(token: string): Promise<FetchStatsResult> {
  const trimmed = token.trim()
  if (!trimmed) {
    return { ok: true, stats: buildDemoStats(), source: 'demo' }
  }
  try {
    const res = await fetch(`${getApiBase()}/v1/admin/stats`, {
      headers: { 'X-Admin-Token': trimmed },
      cache: 'no-store',
    })
    if (res.status === 401) {
      return { ok: false, error: 'Неверный пароль' }
    }
    if (!res.ok) {
      return { ok: false, error: `Сервер ответил ${res.status}` }
    }
    const stats = (await res.json()) as AdminStats
    return { ok: true, stats, source: 'live' }
  } catch {
    // С паролем не подменяем ответ демо — иначе можно принять ошибку сети за «успех».
    return { ok: false, error: 'Нет связи с API. Проверьте, что backend запущен.' }
  }
}
