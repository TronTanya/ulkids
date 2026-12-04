import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb, type Db } from '../src/db.ts'
import { safeEqual, singleHeader } from '../src/lib/security.ts'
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
  const body = res.json() as { deviceId: string; token: string }
  return { ...body, headers: { authorization: `Bearer ${body.token}` } }
}

describe('safeEqual / headers', () => {
  it('compares tokens in constant-ish fashion', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'abcd')).toBe(false)
    expect(safeEqual('', '')).toBe(true)
  })

  it('rejects duplicate header arrays', () => {
    expect(singleHeader('token')).toBe('token')
    expect(singleHeader(['a', 'b'])).toBe('')
    expect(singleHeader(undefined)).toBe('')
  })
})

describe('production config guards', () => {
  it('rejects weak secrets and open CORS in production', () => {
    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        SERVER_SECRET: 'short',
        ADMIN_TOKEN: 'short',
        CORS_ORIGINS: '*',
      }),
    ).toThrow(/SERVER_SECRET/)

    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        SERVER_SECRET: 'x'.repeat(32),
        ADMIN_TOKEN: 'dev-admin-token-please-change',
        CORS_ORIGINS: 'https://admin.example.com',
      }),
    ).toThrow(/ADMIN_PASSWORD|ADMIN_TOKEN/)

    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        SERVER_SECRET: 'x'.repeat(32),
        ADMIN_TOKEN: 'y'.repeat(16),
        CORS_ORIGINS: '*',
      }),
    ).toThrow(/CORS_ORIGINS/)

    const ok = loadConfig({
      NODE_ENV: 'production',
      SERVER_SECRET: 'x'.repeat(32),
      ADMIN_PASSWORD: 'xxXX1234',
      CORS_ORIGINS: 'https://admin.example.com',
    })
    expect(ok.adminToken).toBe('xxXX1234')
    expect(ok.corsOrigins).toEqual(['https://admin.example.com'])
  })
})

describe('admin stats auth', () => {
  it('rejects missing, wrong and forged tokens; never caches', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/stats' })).statusCode).toBe(401)
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/admin/stats',
          headers: { 'x-admin-token': 'wrong-token' },
        })
      ).statusCode,
    ).toBe(401)
    const ok = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: { 'x-admin-token': 'dev-admin-token' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.headers['cache-control']).toBe('no-store')
    expect(ok.headers['x-content-type-options']).toBe('nosniff')
    expect(ok.headers['x-frame-options']).toBe('DENY')
  })

  it('does not expose device ids in recent events', async () => {
    const d = await device()
    await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: { app: 'kids', type: 'app_open', eventId: 'open-sec-1' },
    })
    const stats = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: { 'x-admin-token': 'dev-admin-token' },
    })
    const body = JSON.stringify(stats.json())
    expect(body).not.toContain(d.deviceId)
    expect(body).not.toContain(d.token)
  })
})

describe('analytics input hardening', () => {
  it('requires device auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      payload: { app: 'kids', type: 'app_open' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('rejects unsafe eventId / placeId and ignores client meta', async () => {
    const d = await device()
    const badId = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: { app: 'kids', type: 'app_open', eventId: 'bad id with spaces' },
    })
    expect(badId.statusCode).toBe(400)

    const badPlace = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: {
        app: 'kids',
        type: 'smile_pay',
        eventId: 'ok-id-1',
        placeId: '../../etc/passwd',
      },
    })
    expect(badPlace.statusCode).toBe(400)

    const withMeta = await app.inject({
      method: 'POST',
      url: '/api/v1/analytics/events',
      headers: d.headers,
      payload: {
        app: 'kids',
        type: 'app_open',
        eventId: 'ok-id-2',
        meta: { name: 'Ребёнок', phone: '+7000' },
      },
    })
    expect(withMeta.statusCode).toBe(201)
    const row = db
      .prepare('SELECT meta FROM analytics_events WHERE id = ?')
      .get('ok-id-2') as { meta: string | null }
    expect(row.meta).toBeNull()
  })
})
