/**
 * Analytics for the shared admin panel (ulkids/backend).
 * Fire-and-forget with a small local queue — never blocks gameplay.
 */
import { apiRequest, ensureDevice, isApiEnabled } from './client'

const QUEUE_KEY = 'ulybka.api.analyticsQueue.v1'
const SESSION_KEY = 'ulybka.api.analyticsSession.v1'

export type AnalyticsApp = 'adult' | 'kids'
export type AnalyticsType = 'app_open' | 'smile_pay'

type AnalyticsEvent = {
  eventId: string
  app: AnalyticsApp
  type: AnalyticsType
  placeId?: string | null
}

function readQueue(): AnalyticsEvent[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? (JSON.parse(raw) as AnalyticsEvent[]) : []
  } catch {
    return []
  }
}

function writeQueue(items: AnalyticsEvent[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-100)))
  } catch {
    /* ignore */
  }
}

let flushing = false

export async function flushAnalytics(): Promise<void> {
  if (!isApiEnabled() || flushing) return
  flushing = true
  try {
    let queue = readQueue()
    while (queue.length > 0) {
      const [next] = queue
      try {
        await apiRequest('/v1/analytics/events', {
          method: 'POST',
          body: {
            app: next.app,
            type: next.type,
            eventId: next.eventId,
            placeId: next.placeId ?? null,
          },
          auth: true,
        })
      } catch (error) {
        const status = (error as { status?: number }).status ?? 0
        if (!(status >= 400 && status < 500 && status !== 401 && status !== 429)) break
      }
      queue = readQueue().slice(1)
      writeQueue(queue)
    }
  } finally {
    flushing = false
  }
}

export function trackAnalytics(input: {
  app: AnalyticsApp
  type: AnalyticsType
  placeId?: string | null
  eventId?: string
}) {
  if (!isApiEnabled()) return
  const eventId =
    input.eventId?.trim() ||
    `${input.type}-${input.app}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const queue = readQueue().filter((e) => e.eventId !== eventId)
  queue.push({
    eventId,
    app: input.app,
    type: input.type,
    placeId: input.placeId,
  })
  writeQueue(queue)
  void flushAnalytics()
}

/** One app_open per browser tab session. */
export async function trackKidsAppOpen(): Promise<void> {
  if (!isApiEnabled()) return
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return
    sessionStorage.setItem(SESSION_KEY, '1')
  } catch {
    /* continue */
  }
  try {
    await ensureDevice()
  } catch {
    return
  }
  trackAnalytics({
    app: 'kids',
    type: 'app_open',
    eventId: `open-kids-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  })
}
