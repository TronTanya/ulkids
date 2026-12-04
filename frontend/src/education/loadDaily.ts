import { EDUCATION_CATEGORIES } from './categories'
import { getApiBase } from '../api/client'
import { EDUCATION_CATALOG } from './catalog'
import { pickDailyLessons, todayKey } from './daily'
import { rewardForDifficulty } from './rewards'
import type { QuizLesson } from './types'

const levels = ['easy', 'medium', 'hard'] as const
const storageKey = 'ulybka.quiz.v1'

function install(raw: string) {
  const data = JSON.parse(raw)
  if (data.day !== todayKey() || !Array.isArray(data.questions) || data.questions.length !== 3) {
    throw new Error('Invalid quiz day or count')
  }
  const lessons = levels.map((difficulty, index): QuizLesson => {
    const q = data.questions[index]
    const topic = EDUCATION_CATEGORIES.find(item => item.id === q.category)
    if (!topic) throw new Error('Unknown topic')
    const { title, id: category, themeId } = topic
    if (!Array.isArray(q.options) || q.options.length !== 3 ||
        ![0, 1, 2].includes(q.answer) ||
        ![q.question, q.explanation, ...q.options].every(s => typeof s === 'string' && s.trim())) {
      throw new Error('Invalid question')
    }
    return {
      id: `daily-${data.day}-${index}`, kind: 'quiz', title, category, themeId, difficulty,
      situation: q.question, reward: rewardForDifficulty(difficulty),
      options: q.options.map((label: string, i: number) => ({ label, id: String(i) })),
      correctOptionId: String(q.answer),
      correctExplanation: q.explanation, wrongExplanation: q.explanation,
    }
  })
  EDUCATION_CATALOG.splice(0, EDUCATION_CATALOG.length, ...lessons)
}

try {
  const saved = localStorage.getItem(storageKey)
  if (saved) install(saved)
} catch { /* Expired or unavailable cache. */ }

export async function loadDaily() {
  if (pickDailyLessons().length === 3) return
  const base = getApiBase() || (import.meta.env.DEV ? 'http://localhost:8080/api' : '/api')
  const response = await fetch(base + '/v1/education/daily', { signal: AbortSignal.timeout(65000) })
  if (!response.ok) throw new Error('Quiz unavailable')
  const raw = await response.text()
  install(raw)
  try { localStorage.setItem(storageKey, raw) } catch { /* SQLite retains the set. */ }
}
