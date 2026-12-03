/**
 * Educational financial-literacy engine types.
 * Content is illustrative for kids — never asks for real codes, passwords, or bank details.
 */

export type EducationDifficulty = 'easy' | 'medium' | 'hard'

export type EducationCategory =
  | 'scam_calls'
  | 'sms_codes'
  | 'lost_card'
  | 'pin'
  | 'phishing'
  | 'fake_shops'
  | 'online_games'
  | 'subscriptions'
  | 'pocket_money'
  | 'budgeting'
  | 'purchase_check'
  | 'biometrics'
  | 'personal_data'
  | 'returns'
  | 'suspicious_messages'

export type EducationThemeId =
  | 'theme-scam-calls'
  | 'theme-sms-codes'
  | 'theme-lost-card'
  | 'theme-pin'
  | 'theme-phishing'
  | 'theme-fake-shops'
  | 'theme-online-games'
  | 'theme-subscriptions'
  | 'theme-pocket-money'
  | 'theme-budgeting'
  | 'theme-purchase-check'
  | 'theme-biometrics'
  | 'theme-personal-data'
  | 'theme-returns'
  | 'theme-suspicious-messages'

export type EducationOption = {
  id: string
  label: string
}

export type EducationReward = {
  bonuses: number
  xp: number
}

export type ScenarioEnding = 'success' | 'fail'

export type ScenarioChoice = {
  id: string
  label: string
  nextId: string
}

export type ScenarioNode = {
  id: string
  /** Optional mascot line label shown above the text. */
  speaker?: string
  text: string
  choices?: ScenarioChoice[]
  ending?: ScenarioEnding
  /** Shown when this ending is reached (esp. fail). */
  explanation?: string
}

export type QuizLesson = {
  id: string
  kind: 'quiz'
  category: EducationCategory
  themeId: EducationThemeId
  difficulty: EducationDifficulty
  title: string
  situation: string
  options: EducationOption[]
  correctOptionId: string
  correctExplanation: string
  wrongExplanation: string
  reward: EducationReward
}

export type ScenarioLesson = {
  id: string
  kind: 'scenario'
  category: EducationCategory
  themeId: EducationThemeId
  difficulty: EducationDifficulty
  title: string
  situation: string
  startNodeId: string
  nodes: Record<string, ScenarioNode>
  correctExplanation: string
  wrongExplanation: string
  reward: EducationReward
}

export type EducationLesson = QuizLesson | ScenarioLesson

export type EducationHistoryEntry = {
  lessonId: string
  at: string
  /** True when the reward was granted on this completion. */
  rewardGranted: boolean
  bonusesGranted: number
  xpGranted: number
}

export type EducationProgressState = {
  completedLessonIds: string[]
  unlockedThemeAchievementIds: string[]
  history: EducationHistoryEntry[]
}

export function createEmptyEducationProgress(): EducationProgressState {
  return {
    completedLessonIds: [],
    unlockedThemeAchievementIds: [],
    history: [],
  }
}
