import { registerQuiz } from './quiz.ts'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { z } from 'zod'
import { recordAnalyticsEvent, registerAnalyticsRoutes } from './analytics.ts'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import { registerFamilyRoutes } from './family.ts'
import { registerFamilyPush } from './familyPush.ts'
import { distanceM, yakutskDay } from './lib/geo.ts'
import { SECURITY_HEADERS } from './lib/security.ts'
import { issueToken, newDeviceId, verifyToken } from './lib/token.ts'
import type { Place } from './places.ts'

declare module 'fastify' {
  interface FastifyRequest {
    deviceId?: string
  }
}

const PAYMENT_STATUSES = ['pending', 'approved', 'declined', 'canceled', 'failed', 'timeout'] as const
const FINAL = new Set(['approved', 'declined', 'canceled', 'failed', 'timeout'])

const visitBody = z.object({
  placeId: z.string().min(1).max(100),
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
  accuracyM: z.number().min(0).max(100_000),
})

const paymentBody = z.object({
  id: z.string().min(1).max(200),
  placeId: z.string().max(100).nullish(),
  offerId: z.string().max(100).nullish(),
  amount: z.number().int().min(0).max(1_000_000),
  currency: z.string().min(3).max(3).default('RUB'),
  status: z.enum(PAYMENT_STATUSES),
  failureReason: z.string().max(300).nullish(),
  createdAt: z.number().int().positive().optional(),
})

const progressBody = z.object({
  baseVersion: z.number().int().min(0),
  state: z.record(z.string(), z.unknown()),
})

export function buildApp({ config, db, places, now = Date.now }: {
  config: Config
  db: Db
  places: Place[]
  now?: () => number
}) {
  const app = Fastify({
    logger: config.production ? { level: 'info' } : false,
    bodyLimit: config.maxProgressBytes + 4096,
    trustProxy: true,
  })

  void app.register(cors, {
    origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
  })
  void app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
    // Do not leak rate-limit internals to anonymous clients beyond Retry-After.
    addHeadersOnExceeding: {
      'x-ratelimit-limit': false,
      'x-ratelimit-remaining': false,
      'x-ratelimit-reset': false,
    },
  })

  app.addHook('onSend', async (_req, reply, payload) => {
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      if (!reply.hasHeader(key)) reply.header(key, value)
    }
    return payload
  })

  const placeById = new Map(places.map((p) => [p.placeId, p]))

  const auth = async (req: FastifyRequest, reply: FastifyReply) => {
    const header = req.headers.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    const deviceId = token ? verifyToken(token, config.serverSecret) : null
    if (!deviceId) return reply.code(401).send({ error: 'unauthorized' })
    const row = db.prepare('SELECT id FROM devices WHERE id = ?').get(deviceId)
    if (!row) return reply.code(401).send({ error: 'unknown_device' })
    db.prepare('UPDATE devices SET last_seen_at = ? WHERE id = ?').run(now(), deviceId)
    req.deviceId = deviceId
  }

  const bad = (reply: FastifyReply, error: z.ZodError) =>
    reply.code(400).send({ error: 'invalid_body', details: error.issues.map((i) => i.message) })

  registerQuiz(app, db, now)
  app.get('/api/health', async () => ({ ok: true, time: now() }))

  /* ---- devices: anonymous, no personal data ---- */
  app.post('/api/v1/devices', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async () => {
    const id = newDeviceId()
    const t = now()
    db.prepare('INSERT INTO devices (id, created_at, last_seen_at) VALUES (?, ?, ?)').run(id, t, t)
    return { deviceId: id, token: issueToken(id, config.serverSecret) }
  })

  /* ---- places ---- */
  app.get('/api/v1/places', async (req) => {
    const q = req.query as { category?: string; search?: string }
    const search = (q.search ?? '').trim().toLowerCase()
    return {
      places: places.filter(
        (p) =>
          (!q.category || q.category === 'all' || p.category === q.category) &&
          (!search || `${p.title} ${p.address}`.toLowerCase().includes(search)),
      ),
    }
  })

  app.get('/api/v1/places/:id', async (req, reply) => {
    const place = placeById.get((req.params as { id: string }).id)
    return place ?? reply.code(404).send({ error: 'not_found' })
  })

  /* ---- visits: one-shot proximity check, coordinates are NOT stored ---- */
  app.post('/api/v1/visits', { preHandler: auth }, async (req, reply) => {
    const parsed = visitBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const body = parsed.data
    const place = placeById.get(body.placeId)
    if (!place) return reply.code(404).send({ ok: false, reason: 'Место не найдено' })
    if (place.rewardRule.kind !== 'verified_visit' || place.terminalStatus !== 'available') {
      return reply.code(422).send({ ok: false, reason: 'Здесь нельзя отметиться' })
    }
    if (body.accuracyM > config.maxAccuracyM) {
      return reply.code(422).send({ ok: false, reason: 'Слабый сигнал GPS — выйди на открытое место' })
    }
    const dist = distanceM(body, place)
    if (dist - Math.min(body.accuracyM, 100) > config.visitRadiusM) {
      return reply.code(422).send({
        ok: false,
        reason: `Подойди ближе: до места ещё ${Math.round(dist)} м`,
        distanceM: Math.round(dist),
      })
    }
    const day = yakutskDay(now())
    const existing = db
      .prepare('SELECT id FROM visits WHERE device_id = ? AND place_id = ? AND day = ?')
      .get(req.deviceId!, place.placeId, day) as { id: string } | undefined
    if (existing) return { ok: true, attestationId: existing.id, repeated: true }
    const id = `visit-${place.placeId}-${day}-${newDeviceId().slice(0, 8)}`
    db.prepare('INSERT INTO visits (id, device_id, place_id, day, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, req.deviceId!, place.placeId, day, now())
    return { ok: true, attestationId: id, repeated: false }
  })

  /* ---- payments journal (idempotent, status only moves forward) ---- */
  app.post('/api/v1/payments', { preHandler: auth }, async (req, reply) => {
    const parsed = paymentBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const p = parsed.data
    if (p.placeId && !placeById.has(p.placeId)) {
      return reply.code(404).send({ error: 'unknown_place' })
    }
    const t = now()
    const row = db
      .prepare('SELECT status FROM payments WHERE device_id = ? AND id = ?')
      .get(req.deviceId!, p.id) as { status: string } | undefined
    if (!row) {
      db.prepare(
        `INSERT INTO payments (device_id, id, place_id, offer_id, amount, currency, status, failure_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(req.deviceId!, p.id, p.placeId ?? null, p.offerId ?? null, p.amount, p.currency, p.status, p.failureReason ?? null, p.createdAt ?? t, t)
      if (p.status === 'approved') {
        recordAnalyticsEvent(db, {
          deviceId: req.deviceId!,
          app: 'kids',
          type: 'smile_pay',
          placeId: p.placeId,
          eventId: `pay-${p.id}`,
          now: t,
        })
      }
      return reply.code(201).send({ id: p.id, status: p.status, stored: true })
    }
    if (FINAL.has(row.status) || row.status === p.status) {
      return { id: p.id, status: row.status, stored: false }
    }
    db.prepare('UPDATE payments SET status = ?, failure_reason = ?, updated_at = ? WHERE device_id = ? AND id = ?')
      .run(p.status, p.failureReason ?? null, t, req.deviceId!, p.id)
    if (p.status === 'approved') {
      recordAnalyticsEvent(db, {
        deviceId: req.deviceId!,
        app: 'kids',
        type: 'smile_pay',
        placeId: p.placeId,
        eventId: `pay-${p.id}`,
        now: t,
      })
    }
    return { id: p.id, status: p.status, stored: true }
  })

  app.get('/api/v1/payments', { preHandler: auth }, async (req) => {
    const rows = db
      .prepare(
        `SELECT id, place_id AS placeId, offer_id AS offerId, amount, currency, status,
                failure_reason AS failureReason, created_at AS createdAt, updated_at AS updatedAt
         FROM payments WHERE device_id = ? ORDER BY created_at DESC LIMIT 200`,
      )
      .all(req.deviceId!)
    return { payments: rows }
  })

  /* ---- family: shared quests with the adult app ---- */
  registerFamilyRoutes(app, { db, auth, now, pushNewQuest: registerFamilyPush(app, db, auth) })

  /* ---- analytics + admin stats (Улыбка + Улыбка Kids) ---- */
  registerAnalyticsRoutes(app, { config, db, auth, now })

  /* ---- progress backup (optimistic concurrency) ---- */
  app.get('/api/v1/progress', { preHandler: auth }, async (req, reply) => {
    const row = db
      .prepare('SELECT version, state, updated_at AS updatedAt FROM progress WHERE device_id = ?')
      .get(req.deviceId!) as { version: number; state: string; updatedAt: number } | undefined
    if (!row) return reply.code(404).send({ error: 'no_backup' })
    return { version: row.version, updatedAt: row.updatedAt, state: JSON.parse(row.state) }
  })

  app.put('/api/v1/progress', { preHandler: auth }, async (req, reply) => {
    const parsed = progressBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const json = JSON.stringify(parsed.data.state)
    if (Buffer.byteLength(json) > config.maxProgressBytes) {
      return reply.code(413).send({ error: 'too_large' })
    }
    const force = (req.query as { force?: string }).force === '1'
    const row = db
      .prepare('SELECT version FROM progress WHERE device_id = ?')
      .get(req.deviceId!) as { version: number } | undefined
    const current = row?.version ?? 0
    if (!force && parsed.data.baseVersion !== current) {
      return reply.code(409).send({ error: 'version_conflict', version: current })
    }
    const version = current + 1
    db.prepare(
      `INSERT INTO progress (device_id, version, state, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(device_id) DO UPDATE SET version = excluded.version, state = excluded.state, updated_at = excluded.updated_at`,
    ).run(req.deviceId!, version, json, now())
    return { version }
  })

  return app
}
