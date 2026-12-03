import { getMapKey, supportsWebGl } from './config'
import type { MapErrorKind } from './types'

export type MapCapabilityReport = {
  hasKey: boolean
  hasWebGl: boolean
  online: boolean
  /** Preferred interactive engine when available. */
  preferred: 'mapgl' | 'osm' | 'list'
  blockers: MapErrorKind[]
  messages: Partial<Record<MapErrorKind, string>>
}

const MESSAGES: Record<MapErrorKind, string> = {
  missing_key:
    'Ключ карты не задан. Добавьте VITE_2GIS_MAP_KEY в .env и перезапустите приложение.',
  no_webgl: 'WebGL недоступен в этом браузере — интерактивная карта отключена.',
  offline: 'Нет сети. Показан текстовый список локаций.',
  load_failed: 'Не удалось загрузить карту. Можно пользоваться списком локаций.',
  container: 'Контейнер карты не готов. Нажмите «Повторить».',
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true
  return navigator.onLine !== false
}

/** Decide MapGL → OSM → list without inventing bank endpoints. */
export function assessMapCapabilities(
  options: {
    online?: boolean
    hasWebGl?: boolean
    mapKey?: string
  } = {},
): MapCapabilityReport {
  const hasKey = (options.mapKey ?? getMapKey()).length > 0
  const hasWebGl =
    typeof options.hasWebGl === 'boolean'
      ? options.hasWebGl
      : typeof document === 'undefined'
        ? true
        : supportsWebGl()
  const online =
    typeof options.online === 'boolean' ? options.online : isBrowserOnline()

  const blockers: MapErrorKind[] = []
  if (!hasKey) blockers.push('missing_key')
  if (!hasWebGl) blockers.push('no_webgl')
  if (!online) blockers.push('offline')

  let preferred: MapCapabilityReport['preferred'] = 'mapgl'
  if (!online) preferred = 'list'
  else if (!hasWebGl) preferred = 'list'
  else if (!hasKey) preferred = 'osm'
  else preferred = 'mapgl'

  const messages: Partial<Record<MapErrorKind, string>> = {}
  for (const kind of blockers) messages[kind] = MESSAGES[kind]

  return { hasKey, hasWebGl, online, preferred, blockers, messages }
}

export function mapErrorMessage(kind: MapErrorKind, detail?: string): string {
  const base = MESSAGES[kind]
  return detail ? `${base} ${detail}` : base
}
