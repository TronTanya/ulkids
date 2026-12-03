/**
 * Централизованный игровой баланс «Улыбка».
 *
 * Три независимых ресурса:
 * 1) pet.energy / hunger / mood — потребности питомца (0–100)
 * 2) bonuses — виртуальная валюта (⚡)
 * 3) xp / level — прогресс развития
 */

/** Начальные значения нового профиля. */
export const INITIAL_PET = {
  energy: 80,
  hunger: 75,
  mood: 65,
} as const

export const INITIAL_BONUSES = 80
export const INITIAL_LEVEL = 3
export const INITIAL_XP = 40

/** Максимальный «офлайн»-спад потребностей (защита от обнуления за дни отсутствия). */
export const MAX_OFFLINE_DECAY_MS = 4 * 60 * 60 * 1000

/**
 * Спад потребностей в бодрствовании.
 * У каждого показателя свой интервал.
 */
export const NEED_DECAY = {
  hunger: { amount: 1, intervalMs: 10 * 60 * 1000 },
  energy: { amount: 1, intervalMs: 15 * 60 * 1000 },
  mood: { amount: 1, intervalMs: 20 * 60 * 1000 },
} as const

/** Сон. */
export const SLEEP_DURATION_MS = 15 * 60 * 1000
export const SLEEP_RECOVERY_ENERGY = 40

/**
 * Уход: дельты потребностей после завершения мини-игры.
 * minEnergy — порог pet.energy (0 = действие доступно всегда при прочих условиях).
 */
export const CARE_BALANCE = {
  feed: { hunger: 20, energy: 0, mood: 0, minEnergy: 0 },
  wash: { hunger: 0, energy: 0, mood: 10, minEnergy: 0 },
  play: { hunger: 0, energy: 0, mood: 20, minEnergy: 0 },
  clean: { hunger: 0, energy: 0, mood: 8, minEnergy: 0 },
} as const

/** XP только за действия, которые реально улучшили показатели. */
export const CARE_XP = {
  feed: 15,
  wash: 10,
  play: 15,
  clean: 8,
  sleep: 5,
} as const

/** Защита от двойных тапов / повторной выдачи награды. */
export const CARE_ACTION_COOLDOWN_MS = 500
export const REWARD_ACTION_COOLDOWN_MS = 500

/**
 * Ежедневные / образовательные задания.
 * Штраф за ошибку отключён (ребёнок может повторить попытку).
 */
export const TASK_REWARD_BONUSES = 15
/** @deprecated Education engine never subtracts bonuses for wrong answers. */
export const TASK_PENALTY_BONUSES = 0

/** Магазин. */
export const TOY_COST_BONUSES = 50

/** Обмен бонусов на энергию питомца. */
export const ENERGY_PACK_BONUS_COST = 40
export const ENERGY_PACK_PET_ENERGY = 50

/**
 * Бесплатное восстановление энергии питомца (без покупок и биометрии).
 * Один раз в локальные сутки — дополнительно к бесплатному сну.
 */
export const FREE_DAILY_PET_ENERGY = 30

/** Demo Mode: тестовое пополнение бонусов. */
export const DEMO_BONUS_TOP_UP = 20

/** Награды симулятора оплаты — только Demo Mode. */
export const DEMO_PAY_REWARD_BONUSES = 20
export const DEMO_PAY_REWARD_ENERGY = 15

/** @deprecated aliases for older imports */
export const AWAKE_DECAY_STEP_MS = NEED_DECAY.hunger.intervalMs
export const MAX_AWAKE_DECAY_MS = MAX_OFFLINE_DECAY_MS
export const AWAKE_DECAY = {
  hunger: NEED_DECAY.hunger.amount,
  energy: NEED_DECAY.energy.amount,
  mood: NEED_DECAY.mood.amount,
} as const
export const BONUS_TOP_UP = DEMO_BONUS_TOP_UP
export const HOME_PAY_REWARD_BONUSES = DEMO_PAY_REWARD_BONUSES
export const HOME_PAY_REWARD_ENERGY = DEMO_PAY_REWARD_ENERGY
