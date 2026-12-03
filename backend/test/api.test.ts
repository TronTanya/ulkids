import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb, type Db } from '../src/db.ts'
import { loadPlaces } from '../src/places.ts'

let db: Db
let app: ReturnType<typeof buildApp>
let clock = Date.UTC(2026, 11, 2, 3, 0, 0)

beforeEach(async () => {
  db = openDb(':memory:')
  app = buildApp({
    config: { ...loadConfig({}), corsOrigins: ['*'] },
    db,
    places: loadPlaces(),
    now: () => clock,
  })
  await app.ready()
})

afterEach(async () => {
  await app.close()
  db.close()
})

async function device() {
  const res = await app.inject({ method: 'POST', url: '/api/v1/devices' })
  expect(res.statusCode).toBe(200)
  const body = res.json() as { deviceId: string; token: string }
  return { ...body, headers: { authorization: `Bearer ${body.token}` } }
}

const museum = { placeId: 'place-museum-1', longitude: 129.74635, latitude: 62.03048 }

describe('health & places', () => {
  it('reports health', async () => {
    const res = await app.inject('/api/health')
    expect(res.json()).toMatchObject({ ok: true })
  })

  it('lists and filters places', async () => {
    const all = (await app.inject('/api/v1/places')).json() as { places: unknown[] }
    expect(all.places.length).toBeGreaterThan(3)
    const schools = (await app.inject('/api/v1/places?category=school')).json() as {
      places: Array<{ category: string }>
    }
    expect(schools.places.every((p) => p.category === 'school')).toBe(true)
    expect((await app.inject('/api/v1/places/nope')).statusCode).toBe(404)
  })
})

describe('auth', () => {
  it('rejects missing or forged tokens', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/payments' })).statusCode).toBe(401)
    const forged = await app.inject({
      method: 'GET',
      url: '/api/v1/payments',
      headers: { authorization: 'Bearer abc.def' },
    })
    expect(forged.statusCode).toBe(401)
  })
})

describe('visits', () => {
  it('confirms a visit near the place once per day', async () => {
    const d = await device()
    const near = { ...museum, longitude: museum.longitude + 0.0005, accuracyM: 20 }
    const first = await app.inject({ method: 'POST', url: '/api/v1/visits', headers: d.headers, payload: near })
    expect(first.statusCode).toBe(200)
    expect(first.json()).toMatchObject({ ok: true, repeated: false })
    const again = await app.inject({ method: 'POST', url: '/api/v1/visits', headers: d.headers, payload: near })
    expect(again.json()).toMatchObject({ ok: true, repeated: true })
    clock += 24 * 3600_000
    const nextDay = await app.inject({ method: 'POST', url: '/api/v1/visits', headers: d.headers, payload: near })
    expect(nextDay.json()).toMatchObject({ repeated: false })
  })

  it('rejects far away, imprecise and non-visit places', async () => {
    const d = await device()
    const far = await app.inject({
      method: 'POST', url: '/api/v1/visits', headers: d.headers,
      payload: { ...museum, latitude: museum.latitude + 0.02, accuracyM: 10 },
    })
    expect(far.statusCode).toBe(422)
    expect(far.json().reason).toMatch(/Подойди ближе/)
    const weak = await app.inject({
      method: 'POST', url: '/api/v1/visits', headers: d.headers, payload: { ...museum, accuracyM: 900 },
    })
    expect(weak.statusCode).toBe(422)
    const school = await app.inject({
      method: 'POST', url: '/api/v1/visits', headers: d.headers,
      payload: { placeId: 'place-school-1', longitude: 129.740102, latitude: 62.027992, accuracyM: 5 },
    })
    expect(school.statusCode).toBe(422)
  })

  it('does not store coordinates', async () => {
    const d = await device()
    await app.inject({ method: 'POST', url: '/api/v1/visits', headers: d.headers, payload: { ...museum, accuracyM: 5 } })
    const cols = db.prepare('PRAGMA table_info(visits)').all() as Array<{ name: string }>
    expect(cols.map((c) => c.name)).not.toContain('latitude')
  })
})

describe('payments journal', () => {
  it('is idempotent and only moves forward', async () => {
    const d = await device()
    const tx = { id: 'tx-1', placeId: 'place-school-1', amount: 350, status: 'pending' }
    expect((await app.inject({ method: 'POST', url: '/api/v1/payments', headers: d.headers, payload: tx })).statusCode).toBe(201)
    const done = await app.inject({ method: 'POST', url: '/api/v1/payments', headers: d.headers, payload: { ...tx, status: 'approved' } })
    expect(done.json()).toMatchObject({ status: 'approved', stored: true })
    const back = await app.inject({ method: 'POST', url: '/api/v1/payments', headers: d.headers, payload: { ...tx, status: 'pending' } })
    expect(back.json()).toMatchObject({ status: 'approved', stored: false })
    const list = (await app.inject({ method: 'GET', url: '/api/v1/payments', headers: d.headers })).json()
    expect(list.payments).toHaveLength(1)
    expect(list.payments[0]).toMatchObject({ id: 'tx-1', status: 'approved', amount: 350 })
  })

  it('keeps devices separate and validates input', async () => {
    const a = await device()
    const b = await device()
    await app.inject({ method: 'POST', url: '/api/v1/payments', headers: a.headers, payload: { id: 'x', amount: 1, status: 'approved' } })
    const listB = (await app.inject({ method: 'GET', url: '/api/v1/payments', headers: b.headers })).json()
    expect(listB.payments).toHaveLength(0)
    const invalid = await app.inject({ method: 'POST', url: '/api/v1/payments', headers: a.headers, payload: { id: 'y', amount: -5, status: 'weird' } })
    expect(invalid.statusCode).toBe(400)
  })
})

describe('analytics & admin', () => {
  it('records app opens and smile pays, exposes admin stats', async () => {
    const d = await device()
    const open = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: { app: 'kids', type: 'app_open', eventId: 'open-1' },
    })
    expect(open.statusCode).toBe(201)
    const again = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: { app: 'kids', type: 'app_open', eventId: 'open-1' },
    })
    expect(again.json()).toMatchObject({ stored: false })

    await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: { app: 'adult', type: 'smile_pay', eventId: 'smile-1', placeId: 'place-school-1' },
    })
    await app.inject({
      method: 'POST',
      url: '/api/v1/payments',
      headers: d.headers,
      payload: { id: 'tx-smile', placeId: 'place-school-1', amount: 100, status: 'approved' },
    })

    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/stats' })).statusCode).toBe(401)
    const stats = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: { 'x-admin-token': 'dev-admin-token' },
    })
    expect(stats.statusCode).toBe(200)
    const body = stats.json() as {
      opens: { today: { kids: number; total: number }; all: { kids: number } }
      smilePays: { all: { adult: number; kids: number; total: number } }
      series: unknown[]
      recent: unknown[]
    }
    expect(body.opens.today.kids).toBe(1)
    expect(body.opens.all.kids).toBe(1)
    expect(body.smilePays.all.adult).toBe(1)
    expect(body.smilePays.all.kids).toBe(1)
    expect(body.smilePays.all.total).toBe(2)
    expect(body.series).toHaveLength(14)
    expect(body.recent.length).toBeGreaterThanOrEqual(3)
  })
})

describe('progress backup', () => {
  it('saves, restores and detects conflicts', async () => {
    const d = await device()
    expect((await app.inject({ method: 'GET', url: '/api/v1/progress', headers: d.headers })).statusCode).toBe(404)
    const put = await app.inject({ method: 'PUT', url: '/api/v1/progress', headers: d.headers, payload: { baseVersion: 0, state: { coins: 5 } } })
    expect(put.json()).toEqual({ version: 1 })
    const stale = await app.inject({ method: 'PUT', url: '/api/v1/progress', headers: d.headers, payload: { baseVersion: 0, state: { coins: 1 } } })
    expect(stale.statusCode).toBe(409)
    const forced = await app.inject({ method: 'PUT', url: '/api/v1/progress?force=1', headers: d.headers, payload: { baseVersion: 0, state: { coins: 9 } } })
    expect(forced.json()).toEqual({ version: 2 })
    const got = (await app.inject({ method: 'GET', url: '/api/v1/progress', headers: d.headers })).json()
    expect(got).toMatchObject({ version: 2, state: { coins: 9 } })
  })
})

it('rejects incomplete sets and shares a validated set across requests', async () => {
  const { vi } = await import('vitest')
  const url = '/api/v1/education/daily'
  const items = [1, 2, 3].map(n => ({
    question: 'Вопрос ' + n, options: ['А', 'Б', 'В'], answer: 0, explanation: 'Пример',
  }))
  let valid = false
  const provider = vi.fn(async (address: string) => Response.json(address.endsWith('oauth')
    ? { access_token: 'test' }
    : { choices: [{ message: { content: JSON.stringify(valid ? items : []) } }] }))
  vi.stubEnv('GIGACHAT_AUTH_KEY', 'test')
  vi.stubGlobal('fetch', provider)
  try {
    expect((await app.inject(url)).statusCode).toBe(503)
    clock += 16000
    valid = true
    const [a,b] = await Promise.all([app.inject(url), app.inject(url)])
    expect(a.json().questions).toHaveLength(3)
    expect(b.body).toBe(a.body)
    expect((await app.inject(url)).body).toBe(a.body)
    expect(provider).toHaveBeenCalledTimes(4)
  } finally {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }
})
