import { expect, it } from 'vitest'
import { pickDailyQuiz, TOPICS } from '../src/quizBank.ts'

it('returns three distinct questions with known topics', () => {
  const set = pickDailyQuiz('2026-12-04')
  expect(set).toHaveLength(3)
  const questions = new Set(set.map((item) => item.question))
  const categories = new Set(set.map((item) => item.category))
  expect(questions.size).toBe(3)
  expect(categories.size).toBe(3)
  for (const item of set) {
    expect(TOPICS.some(([id]) => id === item.category)).toBe(true)
    expect(item.options).toHaveLength(3)
    expect(item.answer).toBeGreaterThanOrEqual(0)
    expect(item.answer).toBeLessThanOrEqual(2)
  }
})

it('changes the set across calendar days', () => {
  const a = pickDailyQuiz('2026-12-04').map((item) => item.question).join('|')
  const b = pickDailyQuiz('2026-12-05').map((item) => item.question).join('|')
  expect(a).not.toBe(b)
})
