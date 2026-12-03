import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { openDb, type Db } from '../src/db.ts'
import { loadPlaces } from '../src/places.ts'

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
