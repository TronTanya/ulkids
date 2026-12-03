import { listEducationAchievements } from '../education/achievements'
import { ACHIEVEMENT_CODE_ID } from './ids'
import { hasCodeAchievement } from './task'
import type { GameState } from './types'

export type Achievement = {
  id: string
  title: string
  description: string
  unlocked: boolean
}

export function listAchievements(state: GameState): Achievement[] {
  const education = listEducationAchievements(state).map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    unlocked: a.unlocked,
  }))

  return [
    {
      id: ACHIEVEMENT_CODE_ID,
      title: 'Финансовая защита',
      description:
        'Правильно ответь на вопрос про код из СМС в обучающих заданиях.',
      unlocked: hasCodeAchievement(state),
    },
    {
      id: 'first-smile',
      title: 'Первая улыбка',
      description: 'Познакомились с котёнком Улыбка.',
      unlocked: true,
    },
    ...education,
  ]
}
