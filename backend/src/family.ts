import { randomInt, randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { Db } from './db.ts'

/**
 * Семья: связка взрослой «Улыбки» и «Улыбки Kids».
 * Взрослый создаёт семью и получает код из 6 цифр, ребёнок вводит код
 * в своём приложении. Общие квесты состоят из двух частей — ребёнка
 * и взрослого; квест засчитан, когда отмечены обе.
 * Храним только отображаемые имена, которые ввели сами пользователи.
 */

export type QuestTemplate = {
  id: string
  emoji: string
  title: string
  description: string
  childTask: string
  parentTask: string
  rewardBonuses: number
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  {
    id: 'museum-together',
    emoji: '🏛',
    title: 'Вместе в музей',
    description: 'Сходите вместе в музей и узнайте что-то новое о Якутске.',
    childTask: 'Найди в музее самый старый экспонат',
    parentTask: 'Подтверди, что вы были вместе',
    rewardBonuses: 50,
  },
  {
    id: 'theatre-together',
    emoji: '🎭',
    title: 'Вместе в театр',
    description: 'Сходите вместе на спектакль и обсудите, что больше всего понравилось.',
    childTask: 'Расскажи, какой герой понравился и почему',
    parentTask: 'Подтверди, что вы были на спектакле вместе',
    rewardBonuses: 50,
  },
  {
    id: 'park-together',
    emoji: '🌳',
    title: 'Вместе в парк',
    description: 'Погуляйте вместе в парке и найдите что-то интересное.',
    childTask: 'Найди в парке три разных дерева',
    parentTask: 'Подтверди, что вы гуляли вместе',
    rewardBonuses: 30,
  },
  {
    id: 'family-lunch',
    emoji: '🍱',
    title: 'Семейный обед улыбкой',
    description: 'Пообедайте вместе и оплатите обед улыбкой.',
    childTask: 'Выбери обед и оплати улыбкой',
    parentTask: 'Проверь чек вместе с ребёнком',
    rewardBonuses: 30,
  },
  {
    id: 'shopping-list',
    emoji: '🛒',
    title: 'Покупки по списку',
    description: 'Учимся планировать: список, бюджет и сдача.',
    childTask: 'Составь список и уложись в бюджет',
    parentTask: 'Дай бюджет и проверь сдачу',
    rewardBonuses: 40,
  },
  {
    id: 'piggy-bank',
    emoji: '🐷',
    title: 'Копилка на мечту',
    description: 'Поставьте цель и решите, сколько откладывать каждую неделю.',
    childTask: 'Назови мечту и сколько она стоит',
    parentTask: 'Помоги посчитать, сколько недель копить',
    rewardBonuses: 40,
  },
  {
    id: 'lena-walk',
    emoji: '🌊',
    title: 'Прогулка у Лены',
    description: 'Погуляйте по набережной и сделайте общее фото.',
    childTask: 'Сделай фото с семьёй',
    parentTask: 'Прогуляйтесь вместе 30 минут',
    rewardBonuses: 30,
  },
  {
    id: 'coffee-cocoa',
    emoji: '☕',
    title: 'Кофе и какао',
    description: 'Зайдите в кофейню-партнёра: взрослому кофе, ребёнку какао.',
    childTask: 'Закажи какао сам',
    parentTask: 'Отметь кофе в программе «Улыбки»',
    rewardBonuses: 30,
  },
]

const templateById = new Map(QUEST_TEMPLATES.map((t) => [t.id, t]))

export const FAMILY_MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS families (
     id TEXT PRIMARY KEY,
     invite_code TEXT NOT NULL UNIQUE,
     created_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS family_members (
     family_id TEXT NOT NULL REFERENCES families(id),
     device_id TEXT NOT NULL REFERENCES devices(id),
     role TEXT NOT NULL CHECK (role IN ('parent', 'child')),
     name TEXT NOT NULL,
     joined_at INTEGER NOT NULL,
     PRIMARY KEY (family_id, device_id)
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS family_members_device ON family_members(device_id)`,
  `CREATE TABLE IF NOT EXISTS family_quests (
     id TEXT PRIMARY KEY,
     family_id TEXT NOT NULL REFERENCES families(id),
     template_id TEXT NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('active', 'done', 'canceled')),
     created_by TEXT NOT NULL,
     child_done_at INTEGER,
     child_done_by TEXT,
     parent_done_at INTEGER,
     parent_done_by TEXT,
     created_at INTEGER NOT NULL,
     completed_at INTEGER
   )`,
]

type MemberRow = { familyId: string; deviceId: string; role: 'parent' | 'child'; name: string; joinedAt: number }
type QuestRow = {
  id: string
  templateId: string
  status: 'active' | 'done' | 'canceled'
  createdBy: string
  childDoneAt: number | null
  childDoneBy: string | null
  parentDoneAt: number | null
  parentDoneBy: string | null
  createdAt: number
  completedAt: number | null
}

const nameSchema = z.string().trim().min(1).max(24)
const createBody = z.object({ name: nameSchema })
const joinBody = z.object({ code: z.string().trim().regex(/^\d{6}$/), name: nameSchema })
const questBody = z.object({ templateId: z.string().min(1).max(60) })
const sberBody = z.object({ role: z.enum(['parent', 'child']), name: nameSchema })

/**
 * Демо-«Сбер ID»: взрослый и ребёнок из одной семьи в Сбере попадают
 * в одну и ту же семью без ввода кода. Настоящего Сбер ID здесь нет —
 * это имитация для демонстрации связки двух приложений.
 */
export const SBER_DEMO_FAMILY_ID = 'fam-sber-demo'
const SBER_DEMO_CODE = '240517'

const MAX_ACTIVE_QUESTS = 6

export function registerFamilyRoutes(
  app: FastifyInstance,
  { db, auth, now, pushNewQuest }: {
    db: Db
    auth: (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>
    now: () => number
    pushNewQuest?: (familyId: string, questId: string, title: string) => Promise<void>
  },
) {
  const bad = (reply: FastifyReply, error: z.ZodError) =>
    reply.code(400).send({ error: 'invalid_body', details: error.issues.map((i) => i.message) })

  const membership = (deviceId: string) =>
    db
      .prepare(
        `SELECT family_id AS familyId, device_id AS deviceId, role, name, joined_at AS joinedAt
         FROM family_members WHERE device_id = ?`,
      )
      .get(deviceId) as MemberRow | undefined

  const newCode = (): string => {
    for (let i = 0; i < 20; i += 1) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
      if (!db.prepare('SELECT 1 FROM families WHERE invite_code = ?').get(code)) return code
    }
    throw new Error('no free invite code')
  }

  const snapshot = (me: MemberRow) => {
    const family = db
      .prepare('SELECT id, invite_code AS code, created_at AS createdAt FROM families WHERE id = ?')
      .get(me.familyId) as { id: string; code: string; createdAt: number }
    const members = (
      db
        .prepare(
          `SELECT device_id AS deviceId, role, name, joined_at AS joinedAt
           FROM family_members WHERE family_id = ? ORDER BY role DESC, joined_at`,
        )
        .all(me.familyId) as Omit<MemberRow, 'familyId'>[]
    ).map((m) => ({
      id: m.deviceId.slice(0, 12),
      role: m.role,
      name: m.name,
      joinedAt: m.joinedAt,
      me: m.deviceId === me.deviceId,
    }))
    const nameOf = (deviceId: string | null) =>
      deviceId
        ? ((db
            .prepare('SELECT name FROM family_members WHERE device_id = ?')
            .get(deviceId) as { name: string } | undefined)?.name ?? null)
        : null
    const quests = (
      db
        .prepare(
          `SELECT id, template_id AS templateId, status, created_by AS createdBy,
                  child_done_at AS childDoneAt, child_done_by AS childDoneBy,
                  parent_done_at AS parentDoneAt, parent_done_by AS parentDoneBy,
                  created_at AS createdAt, completed_at AS completedAt
           FROM family_quests WHERE family_id = ? AND status != 'canceled'
           ORDER BY (status = 'active') DESC, created_at DESC LIMIT 30`,
        )
        .all(me.familyId) as QuestRow[]
    ).map((q) => {
      const t = templateById.get(q.templateId)
      return {
        id: q.id,
        templateId: q.templateId,
        emoji: t?.emoji ?? '⭐',
        title: t?.title ?? 'Семейный квест',
        description: t?.description ?? '',
        childTask: t?.childTask ?? '',
        parentTask: t?.parentTask ?? '',
        rewardBonuses: t?.rewardBonuses ?? 0,
        status: q.status,
        createdByRole: q.createdBy,
        child: { doneAt: q.childDoneAt, by: nameOf(q.childDoneBy) },
        parent: { doneAt: q.parentDoneAt, by: nameOf(q.parentDoneBy) },
        createdAt: q.createdAt,
        completedAt: q.completedAt,
      }
    })
    return {
      family: { id: family.id, code: family.code, createdAt: family.createdAt },
      me: { role: me.role, name: me.name },
      members,
      quests,
      serverTime: now(),
    }
  }

  app.get('/api/v1/family/templates', async () => ({ templates: QUEST_TEMPLATES }))

  app.get('/api/v1/family', { preHandler: auth }, async (req, reply) => {
    const me = membership(req.deviceId!)
    if (!me) return reply.code(404).send({ error: 'no_family' })
    return snapshot(me)
  })

  /** Взрослый создаёт семью (или получает уже созданную). */
  app.post('/api/v1/family', { preHandler: auth }, async (req, reply) => {
    const parsed = createBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const existing = membership(req.deviceId!)
    if (existing) {
      if (existing.role !== 'parent') return reply.code(409).send({ error: 'already_child' })
      return snapshot(existing)
    }
    const id = `fam-${randomUUID()}`
    const t = now()
    db.prepare('INSERT INTO families (id, invite_code, created_at) VALUES (?, ?, ?)').run(id, newCode(), t)
    db.prepare(
      'INSERT INTO family_members (family_id, device_id, role, name, joined_at) VALUES (?, ?, ?, ?, ?)',
    ).run(id, req.deviceId!, 'parent', parsed.data.name, t)
    return reply.code(201).send(snapshot(membership(req.deviceId!)!))
  })

  /** Ребёнок (или второй взрослый) присоединяется по коду. */
  app.post(
    '/api/v1/family/join',
    { preHandler: auth, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = joinBody.safeParse(req.body)
      if (!parsed.success) return bad(reply, parsed.error)
      const role = (req.query as { role?: string }).role === 'parent' ? 'parent' : 'child'
      const family = db
        .prepare('SELECT id FROM families WHERE invite_code = ?')
        .get(parsed.data.code) as { id: string } | undefined
      if (!family) return reply.code(404).send({ error: 'bad_code', reason: 'Код не найден. Проверь цифры.' })
      const existing = membership(req.deviceId!)
      if (existing && existing.familyId !== family.id) {
        return reply.code(409).send({ error: 'other_family', reason: 'Сначала выйди из другой семьи.' })
      }
      if (!existing) {
        db.prepare(
          'INSERT INTO family_members (family_id, device_id, role, name, joined_at) VALUES (?, ?, ?, ?, ?)',
        ).run(family.id, req.deviceId!, role, parsed.data.name, now())
      }
      return snapshot(membership(req.deviceId!)!)
    },
  )

  /** Вход через (имитированный) Сбер ID: сразу в общую семью. */
  app.post('/api/v1/family/sber', { preHandler: auth }, async (req, reply) => {
    const parsed = sberBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const t = now()
    if (!db.prepare('SELECT 1 FROM families WHERE id = ?').get(SBER_DEMO_FAMILY_ID)) {
      const taken = db.prepare('SELECT 1 FROM families WHERE invite_code = ?').get(SBER_DEMO_CODE)
      db.prepare('INSERT INTO families (id, invite_code, created_at) VALUES (?, ?, ?)').run(
        SBER_DEMO_FAMILY_ID,
        taken ? newCode() : SBER_DEMO_CODE,
        t,
      )
    }
    const existing = membership(req.deviceId!)
    if (existing && existing.familyId === SBER_DEMO_FAMILY_ID) return snapshot(existing)
    if (existing) db.prepare('DELETE FROM family_members WHERE device_id = ?').run(req.deviceId!)
    db.prepare(
      'INSERT INTO family_members (family_id, device_id, role, name, joined_at) VALUES (?, ?, ?, ?, ?)',
    ).run(SBER_DEMO_FAMILY_ID, req.deviceId!, parsed.data.role, parsed.data.name, t)
    return snapshot(membership(req.deviceId!)!)
  })

  app.post('/api/v1/family/leave', { preHandler: auth }, async (req) => {
    db.prepare('DELETE FROM family_members WHERE device_id = ?').run(req.deviceId!)
    return { ok: true }
  })

  /** Новый общий квест из каталога; его может предложить любой участник. */
  app.post('/api/v1/family/quests', { preHandler: auth }, async (req, reply) => {
    const parsed = questBody.safeParse(req.body)
    if (!parsed.success) return bad(reply, parsed.error)
    const me = membership(req.deviceId!)
    if (!me) return reply.code(404).send({ error: 'no_family' })
    const template = templateById.get(parsed.data.templateId)
    if (!template) return reply.code(404).send({ error: 'unknown_template' })
    const active = db
      .prepare(`SELECT template_id AS templateId FROM family_quests WHERE family_id = ? AND status = 'active'`)
      .all(me.familyId) as { templateId: string }[]
    if (active.some((q) => q.templateId === parsed.data.templateId)) {
      return reply.code(409).send({ error: 'already_active', reason: 'Такой квест уже идёт.' })
    }
    if (active.length >= MAX_ACTIVE_QUESTS) {
      return reply.code(409).send({ error: 'too_many', reason: 'Сначала завершите текущие квесты.' })
    }
    const questId = `fq-${randomUUID()}`
    db.prepare(
      `INSERT INTO family_quests (id, family_id, template_id, status, created_by, created_at)
       VALUES (?, ?, ?, 'active', ?, ?)`,
    ).run(questId, me.familyId, parsed.data.templateId, me.role, now())
    if (me.role === 'parent') {
      void pushNewQuest?.(me.familyId, questId, template.title).catch(() => {
        req.log.warn('Family quest push failed')
      })
    }
    return reply.code(201).send(snapshot(me))
  })

  /** Отметить свою часть квеста. Обе части → квест выполнен. Повтор безопасен. */
  app.post('/api/v1/family/quests/:id/done', { preHandler: auth }, async (req, reply) => {
    const me = membership(req.deviceId!)
    if (!me) return reply.code(404).send({ error: 'no_family' })
    const id = (req.params as { id: string }).id
    const quest = db
      .prepare(
        `SELECT status, child_done_at AS childDoneAt, parent_done_at AS parentDoneAt
         FROM family_quests WHERE id = ? AND family_id = ?`,
      )
      .get(id, me.familyId) as { status: string; childDoneAt: number | null; parentDoneAt: number | null } | undefined
    if (!quest) return reply.code(404).send({ error: 'not_found' })
    if (quest.status === 'canceled') return reply.code(409).send({ error: 'canceled' })
    const t = now()
    if (quest.status === 'active') {
      if (me.role === 'child' && quest.childDoneAt === null) {
        db.prepare('UPDATE family_quests SET child_done_at = ?, child_done_by = ? WHERE id = ?').run(t, me.deviceId, id)
      }
      if (me.role === 'parent' && quest.parentDoneAt === null) {
        db.prepare('UPDATE family_quests SET parent_done_at = ?, parent_done_by = ? WHERE id = ?').run(t, me.deviceId, id)
      }
      db.prepare(
        `UPDATE family_quests SET status = 'done', completed_at = ?
         WHERE id = ? AND status = 'active' AND child_done_at IS NOT NULL AND parent_done_at IS NOT NULL`,
      ).run(t, id)
    }
    return snapshot(me)
  })

  /** Взрослый может отменить квест. */
  app.post('/api/v1/family/quests/:id/cancel', { preHandler: auth }, async (req, reply) => {
    const me = membership(req.deviceId!)
    if (!me) return reply.code(404).send({ error: 'no_family' })
    if (me.role !== 'parent') return reply.code(403).send({ error: 'parent_only' })
    db.prepare(
      `UPDATE family_quests SET status = 'canceled' WHERE id = ? AND family_id = ? AND status = 'active'`,
    ).run((req.params as { id: string }).id, me.familyId)
    return snapshot(me)
  })
}
