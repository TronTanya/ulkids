export type {
  EducationCategory,
  EducationDifficulty,
  EducationHistoryEntry,
  EducationLesson,
  EducationOption,
  EducationProgressState,
  EducationReward,
  EducationThemeId,
  QuizLesson,
  ScenarioChoice,
  ScenarioEnding,
  ScenarioLesson,
  ScenarioNode,
} from './types'
export { createEmptyEducationProgress } from './types'
export {
  EDUCATION_CATEGORIES,
  DIFFICULTY_LABELS,
  categoryMeta,
  themeTitle,
} from './categories'
export {
  EDUCATION_CATALOG,
  getLessonById,
  listLessonsByCategory,
  listLessonsByDifficulty,
  listLessonsByTheme,
} from './catalog'
export { EDUCATION_REWARDS, rewardForDifficulty } from './rewards'
export {
  DAILY_EDUCATION_COUNT,
  pickDailyLessons,
  getDailyLesson,
  dailyEducationCompletionId,
  isDailyEducationDone,
  countDailyEducationDone,
  isDailyEducationSetComplete,
  todayKey,
} from './daily'
export {
  getEducationProgress,
  withEducation,
  isLessonCompleted,
  countCompletedLessons,
  listLearningHistory,
  educationProgressRatio,
} from './progress'
export {
  answerQuizLesson,
  completeScenarioLesson,
  getScenarioNode,
  educationCatalogStats,
  type EducationAnswerResult,
} from './engine'
export {
  listThemeAchievements,
  listEducationAchievements,
  themeLessonsComplete,
  themeProgress,
  type EducationThemeAchievement,
} from './achievements'
