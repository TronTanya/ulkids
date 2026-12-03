import { vi } from 'vitest'
import { describe, expect, it } from 'vitest'
import { baseState } from '../game/__tests__/helpers'
import { runGameCommand } from '../game/engine'
import { getDailyQuestions, isTaskCompleted, submitTaskAnswer } from '../game/task'
import { EDUCATION_CATALOG } from './catalog'
import { pickDailyLessons } from './daily'
import { answerQuizLesson, completeScenarioLesson } from './engine'
import { getEducationProgress } from './progress'

const NOW = Date.parse('2024-07-10T10:00:00+09:00')

describe('education integration with game engine', () => {
  it('TASK command grants once and persists education progress', () => {
    const daily = pickDailyLessons(NOW)
    const quiz = daily.find((l) => l.kind === 'quiz')
    expect(quiz?.kind).toBe('quiz')
    if (!quiz || quiz.kind !== 'quiz') return

    const state = baseState({ bonuses: 30 })
    const first = runGameCommand(
      state,
      { type: 'TASK', questionId: quiz.id, optionId: quiz.correctOptionId },
      NOW,
    )
    expect(first.ok).toBe(true)
    expect(first.state.education.completedLessonIds).toContain(quiz.id)
    expect(first.state.education.history[0]?.lessonId).toBe(quiz.id)
    expect(first.state.bonuses).toBeGreaterThan(30)

    const second = runGameCommand(
      first.state,
      { type: 'TASK', questionId: quiz.id, optionId: quiz.correctOptionId },
      NOW,
    )
    expect(second.state.bonuses).toBe(first.state.bonuses)
    expect(
      second.state.education.completedLessonIds.filter((id) => id === quiz.id),
    ).toHaveLength(1)
  })

  it('wrong TASK answer keeps bonuses and allows later success', () => {
    const quiz = EDUCATION_CATALOG.find((l) => l.kind === 'quiz')
    expect(quiz?.kind).toBe('quiz')
    if (!quiz || quiz.kind !== 'quiz') return
    const wrong = quiz.options.find((o) => o.id !== quiz.correctOptionId)!

    const state = baseState({ bonuses: 25 })
    const miss = runGameCommand(
      state,
      { type: 'TASK', questionId: quiz.id, optionId: wrong.id },
      NOW,
    )
    expect(miss.ok).toBe(false)
    expect(miss.canRetry).toBe(true)
    expect(miss.state.bonuses).toBe(25)

    const hit = runGameCommand(
      miss.state,
      { type: 'TASK', questionId: quiz.id, optionId: quiz.correctOptionId },
      NOW,
    )
    expect(hit.ok).toBe(true)
    expect(hit.state.bonuses).toBe(25 + quiz.reward.bonuses)
  })

  it('scenario command wires through EDUCATION_SCENARIO', () => {
    const scenario = EDUCATION_CATALOG.find((l) => l.id === 'edu-phishing-story')
    expect(scenario?.kind).toBe('scenario')
    if (!scenario || scenario.kind !== 'scenario') return

    const fail = runGameCommand(
      baseState({ bonuses: 10 }),
      {
        type: 'EDUCATION_SCENARIO',
        lessonId: scenario.id,
        endingNodeId: 'phish-fail',
      },
      NOW,
    )
    expect(fail.ok).toBe(false)
    expect(fail.state.bonuses).toBe(10)

    const win = runGameCommand(
      fail.state,
      {
        type: 'EDUCATION_SCENARIO',
        lessonId: scenario.id,
        endingNodeId: 'phish-win',
      },
      NOW,
    )
    expect(win.ok).toBe(true)
    expect(getEducationProgress(win.state).completedLessonIds).toContain(
      scenario.id,
    )
  })

  it('daily set completion uses education daily markers', () => {
    let state = baseState({ bonuses: 0, completedTaskIds: [] })
    const questions = getDailyQuestions(NOW)
    expect(questions.length).toBe(3)

    for (const q of questions) {
      if (q.kind === 'quiz') {
        const result = submitTaskAnswer(
          state,
          q.id,
          q.correctId,
          NOW,
        )
        state = result.state
      } else {
        const lesson = q.lesson
        if (lesson.kind !== 'scenario') continue
        const successNode = Object.values(lesson.nodes).find(
          (n) => n.ending === 'success',
        )
        expect(successNode).toBeTruthy()
        if (!successNode) continue
        const result = completeScenarioLesson(
          state,
          lesson.id,
          successNode.id,
          NOW,
        )
        state = result.state
      }
    }

    expect(isTaskCompleted(state, NOW)).toBe(true)
  })
})

describe('education helpers smoke', () => {
  it('answerQuizLesson rejects unknown ids safely', () => {
    const result = answerQuizLesson(baseState(), 'missing-lesson', 'x', NOW)
    expect(result.correct).toBe(false)
    expect(result.rewardGranted).toBe(false)
  })
})

vi.mock('../education/catalog', () => import('../education/catalog.fixture'))
vi.mock('../education/daily', () => import('../education/daily.fixture'))
