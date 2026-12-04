import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { Db } from './db.ts'
import { pickDailyQuiz } from './quizBank.ts'

const phrase = z.string().trim().min(1).max(300).regex(/[а-яё0-9]/i)
  .refine(s => !/[a-z@<>]|(?:\d[\s-]*){6}|[а-яё]\.[а-яё]/i.test(s))
const distinct = (items: string[]) => new Set(items.map(s => s.toLowerCase())).size === items.length
const questions = z.array(z.object({
  category: z.string().min(1),
  question: phrase,
  options: z.array(phrase).length(3).refine(distinct),
  answer: z.number().int().min(0).max(2),
  explanation: phrase,
})).length(3).refine(items => distinct(items.map(item => item.question)))

export function registerQuiz(app: FastifyInstance, db: Db, now: () => number) {
  db.exec('CREATE TABLE IF NOT EXISTS daily_quiz(day TEXT PRIMARY KEY, body TEXT NOT NULL)')
  app.get('/api/v1/education/daily', async (_, reply) => {
    reply.header('Cache-Control', 'no-store')
    const day = new Date(now() + 9 * 3600000).toISOString().slice(0, 10)
    const read = () => db.prepare('SELECT body FROM daily_quiz WHERE day=?').get(day) as
      | { body: string }
      | undefined
    if (!read()) {
      const items = questions.parse(pickDailyQuiz(day))
      db.prepare('INSERT OR IGNORE INTO daily_quiz VALUES (?,?)').run(day, JSON.stringify(items))
    }
    return { day, questions: JSON.parse(String(read()!.body)) }
  })
}
