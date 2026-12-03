import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { sendNotification } from 'web-push'
import { z } from 'zod'
import type { Db } from './db.ts'
import { SBER_DEMO_FAMILY_ID } from './family.ts'

// Only known browser push services may receive outbound requests.
const pushHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

const endpointSchema = z.string().max(2048).url().refine((value) => {
  const url = URL.parse(value)
  return url !== null && url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    !url.hash && pushHosts.has(url.hostname)
})

const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  }),
})

type Auth = (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>
type SubscriptionRow = { endpoint: string; p256dh: string; auth: string }

export function registerFamilyPush(app: FastifyInstance, db: Db, auth: Auth) {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env
  if (!subject || !publicKey || !privateKey) return undefined

  db.exec(`CREATE TABLE IF NOT EXISTS family_push_subscriptions (
    endpoint TEXT PRIMARY KEY,
    device_id TEXT NOT NULL UNIQUE REFERENCES devices(id) ON DELETE CASCADE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL
  )`)

  app.get('/api/v1/family/push', { preHandler: auth }, async (req, reply) => {
    const membership = db.prepare(
      "SELECT family_id AS familyId FROM family_members WHERE device_id = ? AND role = 'child'",
    ).get(req.deviceId!) as { familyId: string } | undefined
    if (!membership || membership.familyId === SBER_DEMO_FAMILY_ID) {
      return reply.code(403).send({ error: 'private_family_required' })
    }
    const row = db.prepare(
      'SELECT endpoint FROM family_push_subscriptions WHERE device_id = ?',
    ).get(req.deviceId!) as { endpoint: string } | undefined
    return { publicKey, endpoint: row?.endpoint ?? null }
  })

  app.put('/api/v1/family/push', { preHandler: auth }, async (req, reply) => {
    if (req.body === null) {
      db.prepare('DELETE FROM family_push_subscriptions WHERE device_id = ?').run(req.deviceId!)
      return { enabled: false }
    }
    const parsed = subscriptionSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_subscription' })
    const membership = db.prepare(
      "SELECT 1 FROM family_members WHERE device_id = ? AND role = 'child' AND family_id != ?",
    ).get(req.deviceId!, SBER_DEMO_FAMILY_ID)
    if (!membership) return reply.code(403).send({ error: 'private_family_required' })
    const { endpoint, keys } = parsed.data
    const owner = db.prepare('SELECT device_id FROM family_push_subscriptions WHERE endpoint = ?')
      .get(endpoint) as { device_id: string } | undefined
    if (owner && owner.device_id !== req.deviceId) {
      return reply.code(409).send({ error: 'subscription_in_use' })
    }
    db.prepare(`INSERT INTO family_push_subscriptions (endpoint, device_id, p256dh, auth)
      VALUES (?, ?, ?, ?) ON CONFLICT(device_id) DO UPDATE SET
      endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth`
    ).run(endpoint, req.deviceId!, keys.p256dh, keys.auth)
    return { enabled: true }
  })

  return async (familyId: string, questId: string, title: string) => {
    if (familyId === SBER_DEMO_FAMILY_ID) return
    const rows = db.prepare(`SELECT s.endpoint, s.p256dh, s.auth
      FROM family_push_subscriptions s JOIN family_members m ON m.device_id = s.device_id
      WHERE m.family_id = ? AND m.role = 'child'`).all(familyId) as SubscriptionRow[]
    const payload = JSON.stringify({ title: 'Новый семейный квест', body: title, questId })
    await Promise.all(rows.map(async ({ endpoint, p256dh, auth: key }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth: key } }, payload, {
          vapidDetails: { subject, publicKey, privateKey },
          TTL: 3600,
          timeout: 5000,
        })
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode
        if (statusCode === 404 || statusCode === 410) {
          db.prepare('DELETE FROM family_push_subscriptions WHERE endpoint = ? AND p256dh = ? AND auth = ?')
            .run(endpoint, p256dh, key)
        } else {
          app.log.warn({ statusCode }, 'Family quest push delivery failed')
        }
      }
    }))
  }
}
