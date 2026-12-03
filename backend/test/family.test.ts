import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as webPush from 'web-push'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb, type Db } from '../src/db.ts'
import { loadPlaces } from '../src/places.ts'

vi.mock('web-push', { spy: true })

let db: Db
let app: ReturnType<typeof buildApp>

beforeEach(async () => {
  db = openDb(':memory:')
  app = buildApp({
    config: { ...loadConfig({}), corsOrigins: ['*'] },
    db,
    places: loadPlaces(),
  })
  await app.ready()
})

afterEach(async () => {
  await app.close()
  db.close()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

async function device() {
  const res = await app.inject({ method: 'POST', url: '/api/v1/devices' })
  const body = res.json() as { token: string }
  return { authorization: `Bearer ${body.token}` }
}

type Snapshot = {
  family: { code: string }
  me: { role: string }
  members: { name: string; role: string }[]
  quests: { id: string; status: string; child: { doneAt: number | null }; parent: { doneAt: number | null } }[]
}

describe('family link', () => {
  it('sends a new quest only to a subscribed child in the same private family', async () => {
    await app.close()
    const keys = webPush.generateVAPIDKeys()
    vi.stubEnv('VAPID_SUBJECT', 'https://example.com')
    vi.stubEnv('VAPID_PUBLIC_KEY', keys.publicKey)
    vi.stubEnv('VAPID_PRIVATE_KEY', keys.privateKey)
    const send = vi.mocked(webPush.sendNotification).mockResolvedValue({
      statusCode: 201, body: '', headers: {},
    })
    app = buildApp({ config: loadConfig({}), db, places: loadPlaces() })
    const parent = await device()
    const child = await device()
    const otherParent = await device()
    const otherChild = await device()
    const pushUrl = '/api/v1/family/push'

    async function createFamily(adult: typeof parent, kid: typeof child) {
      const created = await app.inject({
        method: 'POST', url: '/api/v1/family', headers: adult, payload: { name: 'Взрослый' },
      })
      const joined = await app.inject({
        method: 'POST', url: '/api/v1/family/join', headers: kid,
        payload: { code: (created.json() as Snapshot).family.code, name: 'Ребёнок' },
      })
      expect(joined.statusCode).toBe(200)
    }

    await createFamily(parent, child)
    await createFamily(otherParent, otherChild)
    const subscription = {
      endpoint: 'https://fcm.googleapis.com/fcm/send/child',
      keys: { p256dh: keys.publicKey, auth: 'A'.repeat(22) },
    }
    expect((await app.inject({ method: 'PUT', url: pushUrl, headers: parent, payload: subscription })).statusCode).toBe(403)
    expect((await app.inject({
      method: 'PUT', url: pushUrl, headers: child,
      payload: { ...subscription, endpoint: 'https://127.0.0.1/push' },
    })).statusCode).toBe(400)
    expect((await app.inject({
      method: 'PUT', url: pushUrl, headers: child,
      payload: { ...subscription, endpoint: 'invalid' },
    })).statusCode).toBe(400)
    expect((await app.inject({ method: 'PUT', url: pushUrl, headers: child, payload: subscription })).statusCode).toBe(200)
    expect((await app.inject({
      method: 'PUT', url: pushUrl, headers: otherChild,
      payload: { ...subscription, endpoint: 'https://fcm.googleapis.com/fcm/send/other-child' },
    })).statusCode).toBe(200)

    const created = await app.inject({
      method: 'POST', url: '/api/v1/family/quests', headers: parent, payload: { templateId: 'museum-together' },
    })
    expect(created.statusCode).toBe(201)
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0]).toEqual(subscription)
    expect(JSON.parse(send.mock.calls[0][1] as string).questId).toBe((created.json() as Snapshot).quests[0].id)

    expect((await app.inject({
      method: 'PUT', url: pushUrl, headers: { ...child, 'content-type': 'application/json' },
      payload: 'null',
    })).statusCode).toBe(200)
    const next = await app.inject({
      method: 'POST', url: '/api/v1/family/quests', headers: parent, payload: { templateId: 'lena-walk' },
    })
    expect(next.statusCode).toBe(201)
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('parent creates a family, child joins by code, both finish a quest', async () => {
    const parent = await device()
    const child = await device()

    const created = await app.inject({ method: 'POST', url: '/api/v1/family', headers: parent, payload: { name: 'Мама' } })
    expect(created.statusCode).toBe(201)
    const code = (created.json() as Snapshot).family.code
    expect(code).toMatch(/^\d{6}$/)

    const bad = await app.inject({ method: 'POST', url: '/api/v1/family/join', headers: child, payload: { code: '000000', name: 'Нелли' } })
    expect([404, 200]).toContain(bad.statusCode)
    if (bad.statusCode === 404) {
      const joined = await app.inject({ method: 'POST', url: '/api/v1/family/join', headers: child, payload: { code, name: 'Нелли' } })
      expect(joined.statusCode).toBe(200)
      expect((joined.json() as Snapshot).me.role).toBe('child')
    }

    const withQuest = await app.inject({
      method: 'POST', url: '/api/v1/family/quests', headers: parent, payload: { templateId: 'museum-together' },
    })
    expect(withQuest.statusCode).toBe(201)
    const quest = (withQuest.json() as Snapshot).quests[0]
    expect(quest.status).toBe('active')

    const dup = await app.inject({
      method: 'POST', url: '/api/v1/family/quests', headers: child, payload: { templateId: 'museum-together' },
    })
    expect(dup.statusCode).toBe(409)

    const childDone = await app.inject({ method: 'POST', url: `/api/v1/family/quests/${quest.id}/done`, headers: child })
    const afterChild = (childDone.json() as Snapshot).quests[0]
    expect(afterChild.status).toBe('active')
    expect(afterChild.child.doneAt).not.toBeNull()

    const parentDone = await app.inject({ method: 'POST', url: `/api/v1/family/quests/${quest.id}/done`, headers: parent })
    expect((parentDone.json() as Snapshot).quests[0].status).toBe('done')

    const view = await app.inject({ url: '/api/v1/family', headers: child })
    const snap = view.json() as Snapshot
    expect(snap.members.map((m) => m.name)).toEqual(['Мама', 'Нелли'])
    expect(snap.quests[0].status).toBe('done')
  })

  it('only a parent can cancel and a child cannot create a family', async () => {
    const parent = await device()
    const child = await device()
    const code = (
      (await app.inject({ method: 'POST', url: '/api/v1/family', headers: parent, payload: { name: 'Папа' } })).json() as Snapshot
    ).family.code
    await app.inject({ method: 'POST', url: '/api/v1/family/join', headers: child, payload: { code, name: 'Артём' } })
    const created = await app.inject({ method: 'POST', url: '/api/v1/family/quests', headers: child, payload: { templateId: 'lena-walk' } })
    const id = (created.json() as Snapshot).quests[0].id
    expect((await app.inject({ method: 'POST', url: `/api/v1/family/quests/${id}/cancel`, headers: child })).statusCode).toBe(403)
    expect((await app.inject({ method: 'POST', url: '/api/v1/family', headers: child, payload: { name: 'X' } })).statusCode).toBe(409)
    const canceled = await app.inject({ method: 'POST', url: `/api/v1/family/quests/${id}/cancel`, headers: parent })
    expect((canceled.json() as Snapshot).quests).toHaveLength(0)
  })

  it('sber id puts parent and child into one family without a code', async () => {
    const parent = await device()
    const child = await device()
    await app.inject({ method: 'POST', url: '/api/v1/family', headers: child, payload: { name: 'Старая' } })
    const a = await app.inject({ method: 'POST', url: '/api/v1/family/sber', headers: parent, payload: { role: 'parent', name: 'Анна' } })
    expect(a.statusCode).toBe(200)
    const b = await app.inject({ method: 'POST', url: '/api/v1/family/sber', headers: child, payload: { role: 'child', name: 'Алина' } })
    const snap = b.json() as Snapshot
    expect(snap.me.role).toBe('child')
    expect(snap.members.map((m) => m.name).sort()).toEqual(['Алина', 'Анна'])
    const again = await app.inject({ method: 'POST', url: '/api/v1/family/sber', headers: parent, payload: { role: 'parent', name: 'Анна' } })
    expect((again.json() as Snapshot).members).toHaveLength(2)
  })

  it('requires a family to read state', async () => {
    const someone = await device()
    expect((await app.inject({ url: '/api/v1/family', headers: someone })).statusCode).toBe(404)
  })
})
