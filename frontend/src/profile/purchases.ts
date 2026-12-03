import type { GameState, PurchaseHistoryEntry } from '../game/types'

export type PurchaseRecord = PurchaseHistoryEntry

export function formatRub(amountKopecks: number): string {
  const rub = amountKopecks / 100
  return `${rub.toLocaleString('ru-RU', {
    maximumFractionDigits: Number.isInteger(rub) ? 0 : 2,
  })} ₽`
}

export function formatPurchaseWhen(
  iso: string,
  now = Date.now(),
): {
  dateLabel: string
  timeLabel: string
} {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: '—', timeLabel: '' }
  }
  const timeLabel = date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const startOfThatDay = new Date(date)
  startOfThatDay.setHours(0, 0, 0, 0)
  const dayDiff = Math.round(
    (startOfToday.getTime() - startOfThatDay.getTime()) / 86_400_000,
  )
  if (dayDiff === 0) {
    return { dateLabel: 'Сегодня', timeLabel }
  }
  if (dayDiff === 1) {
    return { dateLabel: 'Вчера', timeLabel }
  }
  return {
    dateLabel: date.toLocaleDateString('ru-RU'),
    timeLabel,
  }
}

/** Live relative date for display — never trust frozen dateLabel. */
export function purchaseWhenLabel(
  item: Pick<PurchaseRecord, 'at'>,
  now = Date.now(),
): string {
  const { dateLabel, timeLabel } = formatPurchaseWhen(item.at, now)
  if (!timeLabel) return dateLabel
  return `${dateLabel}, ${timeLabel}`
}

export function withLiveWhen(
  item: PurchaseRecord,
  now = Date.now(),
): PurchaseRecord {
  const when = formatPurchaseWhen(item.at, now)
  return { ...item, dateLabel: when.dateLabel, timeLabel: when.timeLabel }
}

function purchaseTimestamp(item: Pick<PurchaseRecord, 'at'>): number {
  const ms = Date.parse(item.at)
  return Number.isFinite(ms) ? ms : 0
}

/** Newest first. Invalid dates sink to the bottom. */
export function sortedPurchases(items: PurchaseRecord[] = []): PurchaseRecord[] {
  return [...items].sort((a, b) => {
    const diff = purchaseTimestamp(b) - purchaseTimestamp(a)
    if (diff !== 0) return diff
    return a.id.localeCompare(b.id)
  })
}

/** Purchases from game state (Home + Profile share this). */
export function listAllPurchases(state: GameState): PurchaseRecord[] {
  return listRealPurchases(state)
}

/** Successful payments only. */
export function listRealPurchases(state: GameState): PurchaseRecord[] {
  const now = Date.now()
  return sortedPurchases(
    (state.purchaseHistory ?? []).map((p) => withLiveWhen(p, now)),
  )
}
