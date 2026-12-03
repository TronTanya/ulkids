import { EDUCATION_CATALOG } from './catalog'
import type { EducationLesson } from './types'

export const DAILY_EDUCATION_COUNT = 3

export function todayKey(now = Date.now()): string {
  const d = new Date(now)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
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

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

/**
 * Stable daily set: changes with the local calendar day, not on every open.
 * Prefers unique categories when the catalog allows it.
 */
export function pickDailyLessons(now = Date.now()): EducationLesson[] {
  const day = todayKey(now)
  const rng = mulberry32(hashSeed(`edu-daily:${day}`))
  const pool = shuffleInPlace([...EDUCATION_CATALOG], rng)
  const picked: EducationLesson[] = []
  const usedCategories = new Set<string>()

  for (const lesson of pool) {
    if (picked.length >= DAILY_EDUCATION_COUNT) break
    if (usedCategories.has(lesson.category)) continue
    picked.push(lesson)
    usedCategories.add(lesson.category)
  }

  // Fallback if catalog is smaller / categories exhausted.
  for (const lesson of pool) {
    if (picked.length >= DAILY_EDUCATION_COUNT) break
    if (picked.some((p) => p.id === lesson.id)) continue
    picked.push(lesson)
  }

  return picked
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
