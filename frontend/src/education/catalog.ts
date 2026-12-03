import type { EducationLesson } from './types'

export const EDUCATION_CATALOG: EducationLesson[] = []

export function getLessonById(id: string): EducationLesson | undefined {
  return EDUCATION_CATALOG.find((lesson) => lesson.id === id)
}

export function listLessonsByTheme(
  themeId: EducationLesson['themeId'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.themeId === themeId)
}

export function listLessonsByCategory(
  category: EducationLesson['category'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.category === category)
}

export function listLessonsByDifficulty(
  difficulty: EducationLesson['difficulty'],
): EducationLesson[] {
  return EDUCATION_CATALOG.filter((lesson) => lesson.difficulty === difficulty)
}
