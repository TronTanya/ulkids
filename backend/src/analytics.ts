import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import { yakutskDay } from './lib/geo.ts'
import { safeEqual, singleHeader } from './lib/security.ts'
import { newDeviceId } from './lib/token.ts'

export const ANALYTICS_MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS analytics_events (
     id TEXT PRIMARY KEY,
     device_id TEXT NOT NULL REFERENCES devices(id),
     app TEXT NOT NULL CHECK (app IN ('adult', 'kids')),
     type TEXT NOT NULL CHECK (type IN ('app_open', 'smile_pay')),
     place_id TEXT,
     meta TEXT,
     created_at INTEGER NOT NULL,
     day TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS analytics_events_type_app_day
     ON analytics_events (type, app, day)`,
  `CREATE INDEX IF NOT EXISTS analytics_events_created
     ON analytics_events (created_at DESC)`,
]

export type AnalyticsApp = 'adult' | 'kids'
export type AnalyticsType = 'app_open' | 'smile_pay'

/** Safe id alphabet — no spaces/control chars that complicate logs or storage. */
const EVENT_ID_RE = /^[A-Za-z0-9_.:-]{1,200}$/
const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,100}$/

const eventBody = z.object({
  app: z.enum(['adult', 'kids']),
  type: z.enum(['app_open', 'smile_pay']),
  placeId: z
    .union([z.string().regex(PLACE_ID_RE), z.null(), z.literal('')])
    .optional()
    .transform((v) => (v ? v : null)),
  eventId: z.string().regex(EVENT_ID_RE).optional(),
})

type CountRow = { c: number | bigint }
type SeriesRow = { day: string; app: string; type: string; c: number | bigint }
type RecentRow = {
  id: string
  app: string
  type: string
  placeId: string | null
  createdAt: number
  day: string
}

function num(v: number | bigint | undefined): number {
  if (typeof v === 'bigint') return Number(v)
  return v ?? 0
}

function emptyByApp() {
  return { adult: 0, kids: 0, total: 0 }
}

function fillByApp(rows: Array<{ app: string; c: number | bigint }>) {
  const out = emptyByApp()
  for (const row of rows) {
    const n = num(row.c)
    if (row.app === 'adult' || row.app === 'kids') out[row.app] += n
    out.total += n
  }
  return out
}

/** Insert an analytics event; returns whether a new row was stored. */
export function recordAnalyticsEvent(
  db: Db,
  input: {
    deviceId: string
    app: AnalyticsApp
    type: AnalyticsType
    placeId?: string | null
    eventId?: string
    now: number
  },
): { id: string; stored: boolean } {
  const id = input.eventId?.trim() || `ae-${newDeviceId()}`
  const existing = db.prepare('SELECT id FROM analytics_events WHERE id = ?').get(id)
  if (existing) return { id, stored: false }
  const day = yakutskDay(input.now)
  db.prepare(
    `INSERT INTO analytics_events (id, device_id, app, type, place_id, meta, created_at, day)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`,
  ).run(id, input.deviceId, input.app, input.type, input.placeId ?? null, input.now, day)
  return { id, stored: true }
}

export function buildAdminStats(db: Db, now: number) {
  const today = yakutskDay(now)
  const dayMs = 24 * 3600_000
  const fromDay = yakutskDay(now - 13 * dayMs)
  const activeSince = now - dayMs

  const opensToday = fillByApp(
    db
      .prepare(
        `SELECT app, COUNT(*) AS c FROM analytics_events
         WHERE type = 'app_open' AND day = ? GROUP BY app`,
      )
      .all(today) as Array<{ app: string; c: number | bigint }>,
  )
  const opensAll = fillByApp(
    db
      .prepare(
        `SELECT app, COUNT(*) AS c FROM analytics_events
         WHERE type = 'app_open' GROUP BY app`,
      )
      .all() as Array<{ app: string; c: number | bigint }>,
  )
  const paysToday = fillByApp(
    db
      .prepare(
        `SELECT app, COUNT(*) AS c FROM analytics_events
         WHERE type = 'smile_pay' AND day = ? GROUP BY app`,
      )
      .all(today) as Array<{ app: string; c: number | bigint }>,
  )
  const paysAll = fillByApp(
    db
      .prepare(
        `SELECT app, COUNT(*) AS c FROM analytics_events
         WHERE type = 'smile_pay' GROUP BY app`,
      )
      .all() as Array<{ app: string; c: number | bigint }>,
  )

  const devicesTotal = num(
    (db.prepare('SELECT COUNT(*) AS c FROM devices').get() as CountRow | undefined)?.c,
  )
  const devicesActive24h = num(
    (
      db
        .prepare('SELECT COUNT(*) AS c FROM devices WHERE last_seen_at >= ?')
        .get(activeSince) as CountRow | undefined
    )?.c,
  )
  const familiesTotal = num(
    (db.prepare('SELECT COUNT(*) AS c FROM families').get() as CountRow | undefined)?.c,
  )
  const linkedFamilies = num(
    (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM (
             SELECT family_id FROM family_members
             GROUP BY family_id
             HAVING SUM(CASE WHEN role = 'parent' THEN 1 ELSE 0 END) > 0
                AND SUM(CASE WHEN role = 'child' THEN 1 ELSE 0 END) > 0
           )`,
        )
        .get() as CountRow | undefined
    )?.c,
  )

  const seriesRaw = db
    .prepare(
      `SELECT day, app, type, COUNT(*) AS c FROM analytics_events
       WHERE day >= ? AND day <= ?
       GROUP BY day, app, type
       ORDER BY day ASC`,
    )
    .all(fromDay, today) as SeriesRow[]

  const days: string[] = []
  for (let i = 13; i >= 0; i -= 1) days.push(yakutskDay(now - i * dayMs))

  const series = days.map((day) => {
    const opens = emptyByApp()
    const smilePays = emptyByApp()
    for (const row of seriesRaw) {
      if (row.day !== day) continue
      const n = num(row.c)
      const bucket = row.type === 'smile_pay' ? smilePays : opens
      if (row.app === 'adult' || row.app === 'kids') bucket[row.app] += n
      bucket.total += n
    }
    return { day, opens, smilePays }
  })

  const recent = (
    db
      .prepare(
        `SELECT id, app, type, place_id AS placeId, created_at AS createdAt, day
         FROM analytics_events ORDER BY created_at DESC LIMIT 40`,
      )
      .all() as RecentRow[]
  ).map((row) => ({
    id: row.id,
    app: row.app as AnalyticsApp,
    type: row.type as AnalyticsType,
    placeId: row.placeId,
    createdAt: row.createdAt,
    day: row.day,
  }))

  return {
    generatedAt: now,
    today,
    opens: { today: opensToday, all: opensAll },
    smilePays: { today: paysToday, all: paysAll },
    devices: { total: devicesTotal, active24h: devicesActive24h },
    families: { total: familiesTotal, linked: linkedFamilies },
    series,
    recent,
  }
}

export function registerAnalyticsRoutes(
  app: FastifyInstance,
  opts: {
    config: Config
    db: Db
    auth: (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>
    now: () => number
  },
) {
  const { config, db, auth, now } = opts

  app.post(
    '/api/v1/analytics/events',
    {
      preHandler: auth,
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (req, reply) => {
      const parsed = eventBody.safeParse(req.body)
      if (!parsed.success) {
        return reply.code(400).send({
          error: 'invalid_body',
          details: parsed.error.issues.map((i) => i.message),
        })
      }
      const body = parsed.data
      const result = recordAnalyticsEvent(db, {
        deviceId: req.deviceId!,
        app: body.app,
        type: body.type,
        placeId: body.placeId,
        eventId: body.eventId,
        now: now(),
      })
      return reply.code(result.stored ? 201 : 200).send(result)
    },
  )

  app.get(
    '/api/v1/admin/stats',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const token = singleHeader(req.headers['x-admin-token'])
      if (!token || !safeEqual(token, config.adminToken)) {
        reply.header('Cache-Control', 'no-store')
        return reply.code(401).send({ error: 'unauthorized' })
      }
      reply.header('Cache-Control', 'no-store')
      return buildAdminStats(db, now())
    },
  )
}
