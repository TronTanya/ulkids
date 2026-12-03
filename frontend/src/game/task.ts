/**
 * Daily task façade over the education engine.
 * Wrong answers never subtract bonuses — the child can retry.
 */
import {
  answerQuizLesson,
  completeScenarioLesson,
  countDailyEducationDone,
  dailyEducationCompletionId,
  isDailyEducationDone,
  isDailyEducationSetComplete,
  isLessonCompleted,
  pickDailyLessons,
  todayKey as educationTodayKey,
  type EducationLesson,
  type EducationOption,
} from '../education'
import {
  TASK_PENALTY_BONUSES,
  TASK_REWARD_BONUSES,
} from './balance.config'
import { ACHIEVEMENT_CODE_ID, TASK_SMS_ID } from './ids'
import type { GameState } from './types'

export { TASK_PENALTY_BONUSES, TASK_REWARD_BONUSES }

export type TaskOption = EducationOption

export type DailyQuestion = {
  id: string
  question: string
  options: TaskOption[]
  correctId: string
  hint: string
  kind: EducationLesson['kind']
  difficulty: EducationLesson['difficulty']
  title: string
  lesson: EducationLesson
}

function lessonToDailyQuestion(lesson: EducationLesson): DailyQuestion {
  if (lesson.kind === 'quiz') {
    return {
      id: lesson.id,
      question: lesson.situation,
      options: lesson.options,
      correctId: lesson.correctOptionId,
      hint: lesson.wrongExplanation,
      kind: 'quiz',
      difficulty: lesson.difficulty,
      title: lesson.title,
      lesson,
    }
  }
  return {
    id: lesson.id,
    question: lesson.situation,
    options: [],
    correctId: '',
    hint: lesson.wrongExplanation,
    kind: 'scenario',
    difficulty: lesson.difficulty,
    title: lesson.title,
    lesson,
  }
}

/** Today's education lessons as daily questions (stable per calendar day). */
export function getDailyQuestions(now = Date.now()): DailyQuestion[] {
  return pickDailyLessons(now).map(lessonToDailyQuestion)
}

/**
 * Snapshot used by older tests / UI that imported a constant array.
 * Prefer {@link getDailyQuestions}.
 */
export const DAILY_QUESTIONS: DailyQuestion[] = getDailyQuestions(
  1_700_000_000_000,
)

/** @deprecated use getDailyQuestions()[0] */
export const TASK_QUESTION = DAILY_QUESTIONS[0]?.question ?? ''
/** @deprecated */
export const TASK_OPTIONS = DAILY_QUESTIONS[0]?.options ?? []
/** @deprecated */
export const TASK_CORRECT_ID = DAILY_QUESTIONS[0]?.correctId ?? ''
/** @deprecated */
export const TASK_WRONG_HINT = DAILY_QUESTIONS[0]?.hint ?? ''

export type TaskResult = {
  state: GameState
  /** Whether the chosen option / scenario path was correct. */
  correct: boolean
  /** First successful completion counted for today or lifetime reward. */
  counted: boolean
  message: string
  achievementUnlocked: boolean
  canRetry?: boolean
  explanation?: string
}

export function todayKey(now = Date.now()): string {
  return educationTodayKey(now)
}

export function dailyCompletionId(
  questionId: string,
  now = Date.now(),
): string {
  return dailyEducationCompletionId(questionId, now)
}

/** @deprecated Fail markers are no longer written (no penalty path). */
export function dailyFailId(questionId: string, now = Date.now()): string {
  return `${dailyCompletionId(questionId, now)}:fail`
}

function hashSeed(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable daily shuffle so the correct answer is not always in the same slot. */
export function shuffledOptions(
  question: DailyQuestion,
  now = Date.now(),
): TaskOption[] {
  if (question.options.length === 0) return []
  const rng = mulberry32(hashSeed(`${todayKey(now)}:${question.id}:opts`))
  const arr = [...question.options]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

export function getDailyQuestion(
  questionId: string,
  now = Date.now(),
): DailyQuestion | undefined {
  return getDailyQuestions(now).find((q) => q.id === questionId)
}

export function isDailyQuestionCorrect(
  state: GameState,
  questionId: string,
  now = Date.now(),
): boolean {
  return isDailyEducationDone(state.completedTaskIds, questionId, now)
}

/** Wrong answers no longer lock the day — always false for new flow. */
export function isDailyQuestionWrong(
  _state: GameState,
  _questionId: string,
  _now = Date.now(),
): boolean {
  return false
}

export function isDailyQuestionDone(
  state: GameState,
  questionId: string,
  now = Date.now(),
): boolean {
  return isDailyEducationDone(state.completedTaskIds, questionId, now)
}

export function countDailyCorrect(state: GameState, now = Date.now()): number {
  return countDailyEducationDone(state.completedTaskIds, now)
}

export function countDailyWrong(_state: GameState, _now = Date.now()): number {
  return 0
}

export function countDailyDone(state: GameState, now = Date.now()): number {
  return countDailyEducationDone(state.completedTaskIds, now)
}

/** Net ⚡ from today's successful answers (no penalties). */
export function dailyBonusNet(state: GameState, now = Date.now()): number {
  return countDailyCorrect(state, now) * TASK_REWARD_BONUSES
}

/** All daily education lessons completed today. */
export function isTaskCompleted(state: GameState, now = Date.now()): boolean {
  return isDailyEducationSetComplete(state.completedTaskIds, now)
}

export function hasCodeAchievement(state: GameState): boolean {
  if (state.completedTaskIds.includes(ACHIEVEMENT_CODE_ID)) return true
  if (state.completedTaskIds.includes(TASK_SMS_ID)) return true
  if (isLessonCompleted(state, TASK_SMS_ID)) return true
  return state.completedTaskIds.some((id) => {
    if (!id.endsWith(`:${TASK_SMS_ID}`) && !id.endsWith(`:edu:${TASK_SMS_ID}`)) {
      return false
    }
    return !state.completedTaskIds.includes(`${id}:fail`)
  })
}

/**
 * Submit a quiz option for a daily (or catalog) lesson.
 * Scenario lessons should use {@link submitScenarioEnding}.
 */
export function submitTaskAnswer(
  state: GameState,
  questionId: string,
  optionId: string,
  now = Date.now(),
): TaskResult {
  if (isDailyQuestionDone(state, questionId, now)) {
    return {
      state,
      correct: true,
      counted: false,
      achievementUnlocked: false,
      canRetry: false,
      message: 'Это задание уже выполненно насегодня',
    }
  }

  const result = answerQuizLesson(state, questionId, optionId, now)
  return {
    state: result.state,
    correct: result.correct,
    counted: result.rewardGranted || result.dailyCounted,
    achievementUnlocked: result.achievementIds.length > 0,
    canRetry: result.canRetry,
    explanation: result.explanation,
    message: result.message,
  }
}

/** Finish a branching scenario on an ending node. */
export function submitScenarioEnding(
  state: GameState,
  lessonId: string,
  endingNodeId: string,
  now = Date.now(),
): TaskResult {
  if (isDailyQuestionDone(state, lessonId, now) && isLessonCompleted(state, lessonId)) {
    return {
      state,
      correct: true,
      counted: false,
      achievementUnlocked: false,
      canRetry: false,
      message: 'Сценарий уже пройден. Награду повторно не начисляем.',
    }
  }

  const result = completeScenarioLesson(state, lessonId, endingNodeId, now)
  return {
    state: result.state,
    correct: result.correct,
    counted: result.rewardGranted || result.dailyCounted,
    achievementUnlocked: result.achievementIds.length > 0,
    canRetry: result.canRetry,
    explanation: result.explanation,
    message: result.message,
  }
}
