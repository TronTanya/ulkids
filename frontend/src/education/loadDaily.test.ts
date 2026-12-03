import { expect, it, vi } from 'vitest'
import { loadDaily } from './loadDaily'
import { todayKey, pickDailyLessons, isDailyEducationSetComplete } from './daily'
import { answerQuizLesson } from './engine'
import { createInitialState } from '../game/initialState'

it('keeps three questions per Yakutsk day and pays only once', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-03T14:59:59Z'))
  const questions = [1, 2, 3].map(n => ({
    category: 'budgeting', question: 'Задание ' + n, options: ['А', 'Б', 'В'], answer: 1, explanation: 'Верно',
  }))
  const request = vi.fn(async () => Response.json({ day: todayKey(), questions }))
  vi.stubGlobal('fetch', request)
  await loadDaily()
  await loadDaily()
  expect(request).toHaveBeenCalledTimes(1)
  let state = createInitialState()
  for (const lesson of pickDailyLessons()) {
    expect(answerQuizLesson(state, lesson.id, '0').dailyCounted).toBe(false)
    const result = answerQuizLesson(state, lesson.id, '1')
    expect(result.rewardGranted).toBe(true)
    state = result.state
    expect(answerQuizLesson(state, lesson.id, '1').rewardGranted).toBe(false)
  }
  expect(isDailyEducationSetComplete(state.completedTaskIds)).toBe(true)
  vi.advanceTimersByTime(1000)
  expect(pickDailyLessons()).toHaveLength(0)
  await loadDaily()
  expect(isDailyEducationSetComplete(state.completedTaskIds)).toBe(false)
  vi.unstubAllGlobals()
})
