import { ACHIEVEMENT_CODE_ID, TASK_SMS_ID } from '../game/ids'
import { withBonuses } from '../game/stats'
import type { GameState } from '../game/types'
import { applyXp } from '../game/xp'
import { EDUCATION_CATALOG, getLessonById } from './catalog'
import {
  dailyEducationCompletionId,
  isDailyEducationDone,
  pickDailyLessons,
} from './daily'
import {
  getEducationProgress,
  isLessonCompleted,
  withEducation,
} from './progress'
import type {
  EducationHistoryEntry,
  EducationLesson,
  EducationThemeId,
  ScenarioLesson,
  ScenarioNode,
} from './types'
import { listThemeAchievements, themeLessonsComplete } from './achievements'

export type EducationAnswerResult = {
  state: GameState
  correct: boolean
  /** Reward applied for the first lifetime completion. */
  rewardGranted: boolean
  /** Marked as done for today's daily set. */
  dailyCounted: boolean
  message: string
  explanation: string
  canRetry: boolean
  achievementIds: string[]
  lesson: EducationLesson
}

function pushUnique(list: string[], id: string): string[] {
  return list.includes(id) ? list : [...list, id]
}

function grantLessonReward(
  state: GameState,
  lesson: EducationLesson,
  now: number,
): {
  state: GameState
  rewardGranted: boolean
  achievementIds: string[]
  bonusesGranted: number
  xpGranted: number
} {
  const progress = getEducationProgress(state)
  if (progress.completedLessonIds.includes(lesson.id)) {
    return {
      state,
      rewardGranted: false,
      achievementIds: [],
      bonusesGranted: 0,
      xpGranted: 0,
    }
  }

  let next = withBonuses(
    state,
    state.bonuses + lesson.reward.bonuses,
  )
  const xpResult = applyXp(next, lesson.reward.xp)
  next = xpResult.state

  const completedLessonIds = pushUnique(progress.completedLessonIds, lesson.id)
  const historyEntry: EducationHistoryEntry = {
    lessonId: lesson.id,
    at: new Date(now).toISOString(),
    rewardGranted: true,
    bonusesGranted: lesson.reward.bonuses,
    xpGranted: xpResult.gained,
  }
  const history = [historyEntry, ...progress.history].slice(0, 100)

  let unlockedThemeAchievementIds = [...progress.unlockedThemeAchievementIds]
  const achievementIds: string[] = []

  // Theme achievements after this lesson is marked complete.
  const previewState = withEducation(next, {
    completedLessonIds,
    unlockedThemeAchievementIds,
    history,
  })
  for (const theme of listThemeAchievements()) {
    if (unlockedThemeAchievementIds.includes(theme.id)) continue
    if (themeLessonsComplete(previewState, theme.id as EducationThemeId)) {
      unlockedThemeAchievementIds = pushUnique(
        unlockedThemeAchievementIds,
        theme.id,
      )
      achievementIds.push(theme.id)
    }
  }

  // Legacy «Финансовая защита» for SMS lesson.
  let completedTaskIds = [...next.completedTaskIds]
  if (
    (lesson.id === TASK_SMS_ID || lesson.category === 'sms_codes') &&
    !completedTaskIds.includes(ACHIEVEMENT_CODE_ID)
  ) {
    completedTaskIds = pushUnique(completedTaskIds, ACHIEVEMENT_CODE_ID)
    achievementIds.push(ACHIEVEMENT_CODE_ID)
  }

  next = withEducation(
    { ...next, completedTaskIds },
    {
      completedLessonIds,
      unlockedThemeAchievementIds,
      history,
    },
  )

  return {
    state: next,
    rewardGranted: true,
    achievementIds,
    bonusesGranted: lesson.reward.bonuses,
    xpGranted: xpResult.gained,
  }
}

function markDailyDone(state: GameState, lessonId: string, now: number): GameState {
  const id = dailyEducationCompletionId(lessonId, now)
  if (state.completedTaskIds.includes(id)) return state
  return {
    ...state,
    completedTaskIds: [...state.completedTaskIds, id],
  }
}

/**
 * Quiz attempt — wrong answers never penalize and never lock the lesson.
 */
export function answerQuizLesson(
  state: GameState,
  lessonId: string,
  optionId: string,
  now = Date.now(),
): EducationAnswerResult {
  const lesson = getLessonById(lessonId)
  if (!lesson || lesson.kind !== 'quiz' || (lesson.id.startsWith('daily-') && !pickDailyLessons(now).includes(lesson))) {
    return {
      state,
      correct: false,
      rewardGranted: false,
      dailyCounted: false,
      message: 'Задание не найдено',
      explanation: '',
      canRetry: false,
      achievementIds: [],
      lesson: lesson ?? EDUCATION_CATALOG[0],
    }
  }

  const correct = optionId === lesson.correctOptionId
  if (!correct) {
    return {
      state,
      correct: false,
      rewardGranted: false,
      dailyCounted: false,
      message: 'Почти! Можно попробовать ещё раз — штрафа нет.',
      explanation: lesson.wrongExplanation,
      canRetry: true,
      achievementIds: [],
      lesson,
    }
  }

  const granted = grantLessonReward(state, lesson, now)
  let next = granted.state
  let dailyCounted = false
  const inDaily = pickDailyLessons(now).some((l) => l.id === lesson.id)
  if (inDaily && !isDailyEducationDone(next.completedTaskIds, lesson.id, now)) {
    next = markDailyDone(next, lesson.id, now)
    dailyCounted = true
  }

  const parts = [lesson.correctExplanation]
  if (granted.rewardGranted) {
    parts.unshift(
      `Верно! +${granted.bonusesGranted} ⚡` +
        (granted.xpGranted > 0 ? ` · +${granted.xpGranted} XP` : ''),
    )
  } else {
    parts.unshift('Верно! Награда за это задание уже была получена ранее.')
  }
  if (granted.achievementIds.length > 0) {
    parts.push('Открыто новое достижение!')
  }

  return {
    state: next,
    correct: true,
    rewardGranted: granted.rewardGranted,
    dailyCounted,
    message: parts.join(' '),
    explanation: lesson.correctExplanation,
    canRetry: false,
    achievementIds: granted.achievementIds,
    lesson,
  }
}

export function getScenarioNode(
  lesson: ScenarioLesson,
  nodeId: string,
): ScenarioNode | undefined {
  return lesson.nodes[nodeId]
}

/**
 * Complete a scenario on success ending. Fail endings do not change rewards.
 */
export function completeScenarioLesson(
  state: GameState,
  lessonId: string,
  endingNodeId: string,
  now = Date.now(),
): EducationAnswerResult {
  const lesson = getLessonById(lessonId)
  if (!lesson || lesson.kind !== 'scenario') {
    return {
      state,
      correct: false,
      rewardGranted: false,
      dailyCounted: false,
      message: 'Сценарий не найден',
      explanation: '',
      canRetry: false,
      achievementIds: [],
      lesson: lesson ?? EDUCATION_CATALOG[0],
    }
  }

  const node = getScenarioNode(lesson, endingNodeId)
  if (!node || !node.ending) {
    return {
      state,
      correct: false,
      rewardGranted: false,
      dailyCounted: false,
      message: 'Продолжай выбирать действия',
      explanation: '',
      canRetry: true,
      achievementIds: [],
      lesson,
    }
  }

  if (node.ending === 'fail') {
    return {
      state,
      correct: false,
      rewardGranted: false,
      dailyCounted: false,
      message: 'Этот путь оказался небезопасным. Можно начать сначала — без штрафа.',
      explanation: node.explanation ?? lesson.wrongExplanation,
      canRetry: true,
      achievementIds: [],
      lesson,
    }
  }

  const granted = grantLessonReward(state, lesson, now)
  let next = granted.state
  let dailyCounted = false
  const inDaily = pickDailyLessons(now).some((l) => l.id === lesson.id)
  if (inDaily && !isDailyEducationDone(next.completedTaskIds, lesson.id, now)) {
    next = markDailyDone(next, lesson.id, now)
    dailyCounted = true
  }

  const parts = [node.explanation ?? lesson.correctExplanation]
  if (granted.rewardGranted) {
    parts.unshift(
      `Отличный выбор! +${granted.bonusesGranted} ⚡` +
        (granted.xpGranted > 0 ? ` · +${granted.xpGranted} XP` : ''),
    )
  } else {
    parts.unshift('Сценарий пройден. Награда уже была получена ранее.')
  }

  return {
    state: next,
    correct: true,
    rewardGranted: granted.rewardGranted,
    dailyCounted,
    message: parts.join(' '),
    explanation: node.explanation ?? lesson.correctExplanation,
    canRetry: false,
    achievementIds: granted.achievementIds,
    lesson,
  }
}

/** Overall catalog progress helpers used by UI. */
export function educationCatalogStats(state: GameState) {
  const total = EDUCATION_CATALOG.length
  const completed = EDUCATION_CATALOG.filter((l) =>
    isLessonCompleted(state, l.id),
  ).length
  return { total, completed, remaining: total - completed }
}
