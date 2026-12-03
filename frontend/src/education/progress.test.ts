import { describe, expect, it } from 'vitest'
import { baseState } from '../game/__tests__/helpers'
import { createEmptyEducationProgress } from './types'
import {
  countCompletedLessons,
  educationProgressRatio,
  getEducationProgress,
  isLessonCompleted,
  listLearningHistory,
  withEducation,
} from './progress'

describe('education progress helpers', () => {
  it('defaults empty education and wraps withEducation', () => {
    const state = baseState({ education: undefined })
    expect(getEducationProgress(state)).toEqual(createEmptyEducationProgress())
    const next = withEducation(state, {
      ...createEmptyEducationProgress(),
      completedLessonIds: ['edu-a'],
    })
    expect(isLessonCompleted(next, 'edu-a')).toBe(true)
    expect(countCompletedLessons(next)).toBe(1)
  })

  it('computes ratio and history', () => {
    const state = withEducation(baseState(), {
      ...createEmptyEducationProgress(),
      completedLessonIds: ['a', 'b'],
      history: [
        {
          lessonId: 'a',
          at: '2024-01-01T00:00:00.000Z',
          rewardGranted: true,
          bonusesGranted: 5,
          xpGranted: 10,
        },
      ],
    })
    expect(listLearningHistory(state)).toHaveLength(1)
    expect(educationProgressRatio(state, 4)).toEqual({
      completed: 2,
      total: 4,
      ratio: 0.5,
      label: '2 / 4',
    })
    expect(educationProgressRatio(state, 0).ratio).toBe(0)
  })
})
