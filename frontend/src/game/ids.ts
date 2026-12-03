import {
  DEMO_BONUS_TOP_UP,
  DEMO_PAY_REWARD_BONUSES,
  DEMO_PAY_REWARD_ENERGY,
  TOY_COST_BONUSES as TOY_COST,
} from './balance.config'

export const TASK_SMS_ID = 'sms-bank-code'
export const ACHIEVEMENT_CODE_ID = 'code-protected'
export const ITEM_TOY_ID = 'toy'

/** Shop toy price in bonuses (⚡). */
export const TOY_COST_BONUSES = TOY_COST
/** Demo-only top-up for bonuses. */
export const BONUS_TOP_UP = DEMO_BONUS_TOP_UP
/** @deprecated use BONUS_TOP_UP */
export const ENERGY_TOP_UP = BONUS_TOP_UP
/** Demo Mode smile-payment rewards. */
export const HOME_PAY_REWARD_BONUSES = DEMO_PAY_REWARD_BONUSES
export const HOME_PAY_REWARD_ENERGY = DEMO_PAY_REWARD_ENERGY
