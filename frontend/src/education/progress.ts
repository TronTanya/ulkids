import { createEmptyEducationProgress, type EducationProgressState } from './types'
import type { GameState } from '../game/types'

export function getEducationProgress(
  state: GameState,
): EducationProgressState {
  return state.education ?? createEmptyEducationProgress()
}

export function withEducation(
  state: GameState,
  education: EducationProgressState,
): GameState {
  return { ...state, education }
}

export function isLessonCompleted(
  state: GameState,
  lessonId: string,
): boolean {
  return getEducationProgress(state).completedLessonIds.includes(lessonId)
}

export function countCompletedLessons(state: GameState): number {
  return getEducationProgress(state).completedLessonIds.length
}

export function listLearningHistory(state: GameState) {
  return getEducationProgress(state).history
}

export function educationProgressRatio(
  state: GameState,
  totalLessons: number,
): { completed: number; total: number; ratio: number; label: string } {
  const completed = countCompletedLessons(state)
  const total = Math.max(0, totalLessons)
  return {
    completed,
    total,
    ratio: total === 0 ? 0 : completed / total,
    label: `${completed} / ${total}`,
  }
}
