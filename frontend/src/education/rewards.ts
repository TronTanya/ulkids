import type { EducationDifficulty, EducationReward } from './types'

/** Rewards by difficulty — never negative; wrong answers grant nothing. */
export const EDUCATION_REWARDS: Record<EducationDifficulty, EducationReward> = {
  easy: { bonuses: 10, xp: 5 },
  medium: { bonuses: 15, xp: 8 },
  hard: { bonuses: 20, xp: 12 },
}

export function rewardForDifficulty(
  difficulty: EducationDifficulty,
): EducationReward {
  return EDUCATION_REWARDS[difficulty]
}
