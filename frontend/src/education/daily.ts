import { EDUCATION_CATALOG } from './catalog'
import type { EducationLesson } from './types'

export const DAILY_EDUCATION_COUNT = 3

export function todayKey(now = Date.now()): string {
  return new Date(now + 9 * 3600000).toISOString().slice(0, 10)
}

export function pickDailyLessons(now = Date.now()): EducationLesson[] {
  return EDUCATION_CATALOG.filter(item => item.id.startsWith(`daily-${todayKey(now)}-`))
}

export function getDailyLesson(
  lessonId: string,
  now = Date.now(),
): EducationLesson | undefined {
  return pickDailyLessons(now).find((l) => l.id === lessonId)
}

export function dailyEducationCompletionId(
  lessonId: string,
  now = Date.now(),
): string {
  return `daily:${todayKey(now)}:edu:${lessonId}`
}

export function isDailyEducationDone(
  completedTaskIds: string[],
  lessonId: string,
  now = Date.now(),
): boolean {
  return completedTaskIds.includes(dailyEducationCompletionId(lessonId, now))
}

export function countDailyEducationDone(
  completedTaskIds: string[],
  now = Date.now(),
): number {
  return pickDailyLessons(now).filter((l) =>
    isDailyEducationDone(completedTaskIds, l.id, now),
  ).length
}

export function isDailyEducationSetComplete(
  completedTaskIds: string[],
  now = Date.now(),
): boolean {
  const daily = pickDailyLessons(now)
  return (
    daily.length > 0 &&
    daily.every((l) => isDailyEducationDone(completedTaskIds, l.id, now))
  )
}
