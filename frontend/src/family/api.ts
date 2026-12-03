import { ApiError, apiRequest, isApiEnabled } from '../api/client'

/** Связка с взрослой «Улыбкой»: семья и общие квесты (см. backend/src/family.ts). */

export type FamilyRole = 'parent' | 'child'

export type FamilyMember = {
  id: string
  role: FamilyRole
  name: string
  joinedAt: number
  me: boolean
}

export type QuestPart = { doneAt: number | null; by: string | null }

export type FamilyQuest = {
  id: string
  templateId: string
  emoji: string
  title: string
  description: string
  childTask: string
  parentTask: string
  rewardBonuses: number
  status: 'active' | 'done'
  createdByRole: FamilyRole
  child: QuestPart
  parent: QuestPart
  createdAt: number
  completedAt: number | null
}

export type QuestTemplate = {
  id: string
  emoji: string
  title: string
  description: string
  childTask: string
  parentTask: string
  rewardBonuses: number
}

export type FamilySnapshot = {
  family: { id: string; code: string; createdAt: number }
  me: { role: FamilyRole; name: string }
  members: FamilyMember[]
  quests: FamilyQuest[]
  serverTime: number
}

export const familyAvailable = isApiEnabled

/** `null` when this device is not in a family yet. */
export async function fetchFamily(): Promise<FamilySnapshot | null> {
  try {
    return await apiRequest<FamilySnapshot>('/v1/family', { auth: true })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export async function fetchTemplates(): Promise<QuestTemplate[]> {
  return (await apiRequest<{ templates: QuestTemplate[] }>('/v1/family/templates')).templates
}

export function joinFamily(code: string, name: string) {
  return apiRequest<FamilySnapshot>('/v1/family/join', {
    method: 'POST',
    auth: true,
    body: { code: code.trim(), name: name.trim() },
  })
}

/** Семья из (имитированного) Сбер ID — общая со взрослой «Улыбкой». */
export const SBER_FAMILY_ID = 'fam-sber-demo'

/** Имитация входа через Сбер ID: ребёнок сразу в семье взрослого, без кода. */
export function sberJoinFamily(name: string) {
  return apiRequest<FamilySnapshot>('/v1/family/sber', {
    method: 'POST',
    auth: true,
    body: { role: 'child', name: name.trim() },
  })
}

export function createQuest(templateId: string) {
  return apiRequest<FamilySnapshot>('/v1/family/quests', {
    method: 'POST',
    auth: true,
    body: { templateId },
  })
}

export function markQuestDone(questId: string) {
  return apiRequest<FamilySnapshot>(`/v1/family/quests/${encodeURIComponent(questId)}/done`, {
    method: 'POST',
    auth: true,
  })
}

export function leaveFamily() {
  return apiRequest<{ ok: true }>('/v1/family/leave', { method: 'POST', auth: true })
}

/** Human message from an API error body (`reason`) or a fallback. */
export function familyErrorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    const reason = (error.body as { reason?: unknown } | null)?.reason
    if (typeof reason === 'string') return reason
    if (error.status === 404) return 'Код не найден. Проверь цифры.'
    return fallback
  }
  return 'Нет связи с сервером. Попробуй ещё раз.'
}
