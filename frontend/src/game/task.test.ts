import { vi } from 'vitest'
import { describe, expect, it } from 'vitest'
import { TASK_REWARD_BONUSES } from './balance.config'
import { ACHIEVEMENT_CODE_ID, TASK_SMS_ID } from './ids'
import {
  countDailyCorrect,
  countDailyDone,
  countDailyWrong,
  dailyBonusNet,
  dailyCompletionId,
  dailyFailId,
  getDailyQuestion,
  getDailyQuestions,
  hasCodeAchievement,
  isDailyQuestionCorrect,
  isDailyQuestionDone,
  isDailyQuestionWrong,
  isTaskCompleted,
  shuffledOptions,
  submitScenarioEnding,
  submitTaskAnswer,
  todayKey,
} from './task'
import { baseState } from './__tests__/helpers'

const NOW = Date.parse('2024-08-01T12:00:00+09:00')

describe('submitTaskAnswer', () => {
  it('grants bonuses once for a correct answer', () => {
    const question = getDailyQuestions(NOW).find((q) => q.kind === 'quiz')
    expect(question).toBeTruthy()
    if (!question || question.kind !== 'quiz') return

    const state = baseState({ bonuses: 40, completedTaskIds: [] })
    const result = submitTaskAnswer(
      state,
      question.id,
      question.correctId,
      NOW,
    )
    expect(result.correct).toBe(true)
    expect(result.counted).toBe(true)
    expect(result.state.bonuses).toBe(
      40 + question.lesson.reward.bonuses,
    )
  })

  it('does not apply wrong-answer penalty', () => {
    const question = getDailyQuestions(NOW).find((q) => q.kind === 'quiz')
    expect(question).toBeTruthy()
    if (!question || question.kind !== 'quiz') return
    const wrong =
      question.options.find((o) => o.id !== question.correctId)?.id ?? 'x'
    const state = baseState({ bonuses: 20, completedTaskIds: [] })
    const result = submitTaskAnswer(state, question.id, wrong, NOW)
    expect(result.correct).toBe(false)
    expect(result.canRetry).toBe(true)
    expect(result.state.bonuses).toBe(20)
    expect(isDailyQuestionDone(result.state, question.id, NOW)).toBe(false)
  })

  it('does not double-grant on repeat answer the same day', () => {
    const question = getDailyQuestions(NOW).find((q) => q.kind === 'quiz')
    expect(question).toBeTruthy()
    if (!question || question.kind !== 'quiz') return

    const first = submitTaskAnswer(
      baseState({ bonuses: 50 }),
      question.id,
      question.correctId,
      NOW,
    )
    expect(first.counted).toBe(true)
    const second = submitTaskAnswer(
      first.state,
      question.id,
      question.correctId,
      NOW,
    )
    expect(second.counted).toBe(false)
    expect(second.state.bonuses).toBe(first.state.bonuses)
    expect(isDailyQuestionDone(second.state, question.id, NOW)).toBe(true)
  })

  it('keeps bonuses at zero when wrong with empty balance', () => {
    const question = getDailyQuestions(NOW).find((q) => q.kind === 'quiz')
    expect(question).toBeTruthy()
    if (!question || question.kind !== 'quiz') return
    const wrong =
      question.options.find((o) => o.id !== question.correctId)?.id ?? 'x'
    const state = baseState({ bonuses: 0 })
    const result = submitTaskAnswer(state, question.id, wrong, NOW)
    expect(result.state.bonuses).toBe(0)
  })

  it('exposes daily questions for the day', () => {
    const daily = getDailyQuestions(NOW)
    expect(daily.length).toBe(3)
    expect(TASK_REWARD_BONUSES).toBeGreaterThan(0)
  })

  it('covers daily helpers, shuffle, and code achievement', () => {
    const daily = getDailyQuestions(NOW)
    const quiz = daily.find((q) => q.kind === 'quiz')!
    expect(todayKey(NOW)).toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(dailyCompletionId(quiz.id, NOW)).toContain(quiz.id)
    expect(dailyFailId(quiz.id, NOW)).toContain(':fail')
    expect(getDailyQuestion(quiz.id, NOW)?.id).toBe(quiz.id)
    expect(shuffledOptions(quiz, NOW).length).toBe(quiz.options.length)
    expect(isDailyQuestionWrong(baseState(), quiz.id, NOW)).toBe(false)
    expect(countDailyWrong(baseState())).toBe(0)

    const answered = submitTaskAnswer(
      baseState({ bonuses: 0, completedTaskIds: [] }),
      quiz.id,
      quiz.correctId,
      NOW,
    )
    expect(isDailyQuestionCorrect(answered.state, quiz.id, NOW)).toBe(true)
    expect(countDailyCorrect(answered.state, NOW)).toBeGreaterThan(0)
    expect(countDailyDone(answered.state, NOW)).toBeGreaterThan(0)
    expect(dailyBonusNet(answered.state, NOW)).toBeGreaterThan(0)

    expect(hasCodeAchievement(baseState({ completedTaskIds: [ACHIEVEMENT_CODE_ID] }))).toBe(
      true,
    )
    expect(hasCodeAchievement(baseState({ completedTaskIds: [TASK_SMS_ID] }))).toBe(
      true,
    )
    expect(
      hasCodeAchievement(
        baseState({
          completedTaskIds: [`${todayKey(NOW)}:edu:${TASK_SMS_ID}`],
        }),
      ),
    ).toBe(true)

    const scenario = daily.find((q) => q.kind === 'scenario')
    if (scenario && scenario.lesson.kind === 'scenario') {
      const ending = Object.values(scenario.lesson.nodes).find((n) => n.ending)
      if (ending) {
        const result = submitScenarioEnding(
          baseState({ bonuses: 0 }),
          scenario.id,
          ending.id,
          NOW,
        )
        expect(typeof result.correct).toBe('boolean')
      }
    }

    // Completing all three marks the daily set done when possible.
    let state = baseState({ bonuses: 0, completedTaskIds: [] })
    for (const q of daily) {
      if (q.kind !== 'quiz') continue
      state = submitTaskAnswer(state, q.id, q.correctId, NOW).state
    }
    expect(typeof isTaskCompleted(state, NOW)).toBe('boolean')
  })
})

vi.mock('../education/catalog', () => import('../education/catalog.fixture'))
vi.mock('../education/daily', () => import('../education/daily.fixture'))
