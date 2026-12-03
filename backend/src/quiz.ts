import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { Db } from './db.ts'

const phrase = z.string().trim().min(1).max(300).regex(/[а-яё0-9]/i)
  .refine(s => !/[a-z@<>]|(?:\d[\s-]*){6}|[а-яё]\.[а-яё]/i.test(s))
const distinct = (items: string[]) => new Set(items.map(s => s.toLowerCase())).size === items.length
const questions = z.array(z.object({
  question: phrase,
  options: z.array(phrase).length(3).refine(distinct),
  answer: z.number().int().min(0).max(2),
  explanation: phrase,
})).length(3).refine(items => distinct(items.map(item => item.question)))

const topics = [
  ['scam_calls', 'Мошеннический звонок'],
  ['sms_codes', 'Код из СМС'],
  ['lost_card', 'Потеря карты'],
  ['pin', 'PIN-код'],
  ['phishing', 'Фишинговая ссылка'],
  ['fake_shops', 'Поддельный магазин'],
  ['online_games', 'Онлайн-игры'],
  ['subscriptions', 'Платные подписки'],
  ['pocket_money', 'Карманные деньги'],
  ['budgeting', 'Планирование расходов'],
  ['purchase_check', 'Проверка суммы'],
  ['biometrics', 'Биометрия'],
  ['personal_data', 'Персональные данные'],
  ['returns', 'Возврат товара'],
  ['suspicious_messages', 'Подозрительные сообщения'],
] as const

async function generate(day: string, key: string) {
  const offset = Math.floor(Date.parse(day) / 86400000)
  const selected = [0, 5, 10].map(step => topics[(offset + step) % topics.length])
  const auth = await fetch('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Basic ' + key, RqUID: randomUUID() },
    body: new URLSearchParams({ scope: process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS' }),
  })
  if (!auth.ok) throw new Error('OAuth HTTP ' + auth.status)
  const { access_token } = z.object({ access_token: z.string().min(1) }).parse(await auth.json())
  const reply = await fetch('https://api.giga.chat/v1/chat/completions', {
    method: 'POST', signal: AbortSignal.timeout(45000),
    headers: { Authorization: 'Bearer ' + access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.GIGACHAT_MODEL || 'GigaChat-2',
      messages: [{ role: 'user', content: `Придумай на ${day} три разные короткие задачи для детей 8–12 лет.
По порядку: простая, средняя и сложная. Темы строго по порядку: ${selected.map(topic => topic[1]).join(", ")}.
Меняй обстоятельства и суммы. Только вымышленные ситуации. Никогда не проси данные ребёнка, не указывай контакты, ссылки или коды. В сомнительных ситуациях советуй обратиться к взрослому.
Верни только JSON-массив из трёх объектов вида {"question":"Ситуация и вопрос?","options":["вариант","вариант","вариант"],"answer":0,"explanation":"Почему верно"}.
answer — индекс единственного правильного варианта от 0 до 2. Проверь расчёты. Текст на русском без латиницы. Каждая строка до 200 символов.` }],
    }),
  })
  if (!reply.ok) throw new Error('GigaChat HTTP ' + reply.status)
  const result = await reply.json() as { choices: { message: { content: string } }[] }
  const raw = result.choices[0].message.content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
  return questions.parse(JSON.parse(raw)).map((item, i) => ({ ...item, category: selected[i][0] }))
}

export function registerQuiz(app: FastifyInstance, db: Db, now: () => number) {
  db.exec('CREATE TABLE IF NOT EXISTS daily_quiz(day TEXT PRIMARY KEY, body TEXT NOT NULL)')
  const pending = new Map<string, Promise<void>>()
  let retryAt = 0
  app.get('/api/v1/education/daily', async (_, reply) => {
    reply.header('Cache-Control', 'no-store')
    const day = new Date(now() + 9 * 3600000).toISOString().slice(0, 10)
    const read = () => db.prepare('SELECT body FROM daily_quiz WHERE day=?').get(day)
    if (!read()) {
      const key = process.env.GIGACHAT_AUTH_KEY?.trim().replace(/^Basic\s+/i, '')
      if (!key) return reply.code(503).send({ error: 'quiz_unconfigured' })
      if (now() < retryAt) return reply.code(503).send({ error: 'quiz_unavailable' })
      if (!pending.has(day)) {
        pending.set(day, generate(day, key).then(items => {
          db.prepare('INSERT OR IGNORE INTO daily_quiz VALUES (?,?)').run(day, JSON.stringify(items))
        }).finally(() => pending.delete(day)))
      }
      try {
        await pending.get(day)
      } catch (error) {
        retryAt = now() + 15000
        console.warn('Daily quiz:', error instanceof Error && /^(OAuth|GigaChat) HTTP \d+$/.test(error.message)
          ? error.message : 'Network, TLS or invalid response')
        return reply.code(503).send({ error: 'quiz_unavailable' })
      }
    }
    return { day, questions: JSON.parse(String(read()!.body)) }
  })
}
