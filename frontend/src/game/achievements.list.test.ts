import { describe, expect, it } from 'vitest'
import { ACHIEVEMENT_CODE_ID } from './ids'
import { listAchievements } from './achievements'
import { baseState } from './__tests__/helpers'

describe('listAchievements', () => {
  it('includes financial protection and first-smile entries', () => {
    const list = listAchievements(baseState())
    expect(list.some((a) => a.id === ACHIEVEMENT_CODE_ID)).toBe(true)
    expect(list.some((a) => a.id === 'first-smile' && a.unlocked)).toBe(true)
  })

  it('marks SMS code achievement when completedTaskIds contains it', () => {
    const locked = listAchievements(baseState({ completedTaskIds: [] }))
    expect(locked.find((a) => a.id === ACHIEVEMENT_CODE_ID)?.unlocked).toBe(
      false,
    )
    const unlocked = listAchievements(
      baseState({ completedTaskIds: [ACHIEVEMENT_CODE_ID] }),
    )
    expect(unlocked.find((a) => a.id === ACHIEVEMENT_CODE_ID)?.unlocked).toBe(
      true,
    )
  })
})
