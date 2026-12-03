import type { GameState } from '../game/types'
import { EDUCATION_CATEGORIES, themeTitle } from './categories'
import { listLessonsByTheme } from './catalog'
import { getEducationProgress } from './progress'
import type { EducationThemeId } from './types'

export type EducationThemeAchievement = {
  id: EducationThemeId
  title: string
  description: string
  unlocked: boolean
  current: number
  target: number
}

export function listThemeAchievements(): Omit<
  EducationThemeAchievement,
  'unlocked' | 'current' | 'target'
>[] {
  return EDUCATION_CATEGORIES.map((cat) => ({
    id: cat.themeId,
    title: `Тема: ${cat.title}`,
    description: `Пройди все задания по теме «${cat.title}».`,
  }))
}

export function themeLessonsComplete(
  state: GameState,
  themeId: EducationThemeId,
): boolean {
  const lessons = listLessonsByTheme(themeId)
  if (lessons.length === 0) return false
  const done = new Set(getEducationProgress(state).completedLessonIds)
  return lessons.every((l) => done.has(l.id))
}

export function themeProgress(
  state: GameState,
  themeId: EducationThemeId,
): { current: number; target: number; done: boolean } {
  const lessons = listLessonsByTheme(themeId)
  const doneSet = new Set(getEducationProgress(state).completedLessonIds)
  const current = lessons.filter((l) => doneSet.has(l.id)).length
  const target = lessons.length
  return { current, target, done: target > 0 && current >= target }
}

export function listEducationAchievements(
  state: GameState,
): EducationThemeAchievement[] {
  const unlocked = new Set(
    getEducationProgress(state).unlockedThemeAchievementIds,
  )
  return EDUCATION_CATEGORIES.map((cat) => {
    const { current, target, done } = themeProgress(state, cat.themeId)
    return {
      id: cat.themeId,
      title: `Тема: ${themeTitle(cat.themeId)}`,
      description: `Пройди все задания по теме «${cat.title}».`,
      unlocked: done || unlocked.has(cat.themeId),
      current,
      target,
    }
  })
}
