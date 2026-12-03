import {
  ENERGY_PACK_BONUS_COST,
  ENERGY_PACK_PET_ENERGY,
} from '../game/balance.config'
import { ACHIEVEMENT_CODE_ID } from '../game/ids'
import {
  BADGE_ANIME_FAN,
  BADGE_CINEMA_FAN,
  BADGE_RIDE_FAN,
  BADGE_SCHOOL_LUNCH,
  BADGE_YOUNG_BARISTA,
  BADGE_YOUNG_EXPLORER,
} from '../map/catalog'

export type AchievementStatus = 'locked' | 'progress' | 'done'

export type FeaturedAchievementId =
  | 'caring-owner'
  | 'smile-payment'
  | 'city-explorer'
  | typeof ACHIEVEMENT_CODE_ID

export type FeaturedAchievementDef = {
  id: FeaturedAchievementId
  title: string
  description: string
  /** Target count for progress bars; 1 = binary */
  target: number
  actionLabel: string
  action: 'map' | 'task' | 'pet' | 'none'
  featured: true
}

export type LocationRewardDef = {
  id: string
  title: string
  description: string
  badgeId: string
  placeTitle: string
}

/** Four featured cards from the rewards mockup. */
export const FEATURED_ACHIEVEMENTS: FeaturedAchievementDef[] = [
  {
    id: 'caring-owner',
    title: 'Заботливый хозяин',
    description: 'Заверши 3 действия ухода за котёнком.',
    target: 3,
    actionLabel: 'К питомцу',
    action: 'pet',
    featured: true,
  },
  {
    id: 'smile-payment',
    title: 'Оплата улыбкой',
    description: 'Подтверди первую успешную оплату на карте.',
    target: 1,
    actionLabel: 'На карту',
    action: 'map',
    featured: true,
  },
  {
    id: 'city-explorer',
    title: 'Исследователь города',
    description: 'Получи подтверждение в 3 разных локациях.',
    target: 3,
    actionLabel: 'На карту',
    action: 'map',
    featured: true,
  },
  {
    id: ACHIEVEMENT_CODE_ID,
    title: 'Финансовая защита',
    description: 'Правильно ответь на вопрос про код из СМС в ежедневных заданиях.',
    target: 1,
    actionLabel: 'К заданию',
    action: 'task',
    featured: true,
  },
]

/** Partner / place badges shown in the full list. */
export const LOCATION_REWARDS: LocationRewardDef[] = [
  {
    id: 'loc-school',
    title: 'Школьный обед',
    description: 'Сделай успешную оплату в школе № 26.',
    badgeId: BADGE_SCHOOL_LUNCH,
    placeTitle: 'Школа № 26',
  },
  {
    id: 'loc-museum',
    title: 'Юный исследователь',
    description: 'Подтверди визит в музее.',
    badgeId: BADGE_YOUNG_EXPLORER,
    placeTitle: 'Музей истории Якутии',
  },
  {
    id: 'loc-cinema',
    title: 'Киноман',
    description: 'Сделай успешную оплату в кинотеатре.',
    badgeId: BADGE_CINEMA_FAN,
    placeTitle: 'Кинотеатр «Центральный»',
  },
  {
    id: 'loc-kyo',
    title: 'Аниме-фанат',
    description: 'Сделай успешную оплату в Кио.',
    badgeId: BADGE_ANIME_FAN,
    placeTitle: 'Кио',
  },
  {
    id: 'loc-cafe',
    title: 'Юный бариста',
    description: 'Сделай успешную оплату в Traveler’s Coffee.',
    badgeId: BADGE_YOUNG_BARISTA,
    placeTitle: 'Traveler’s Coffee',
  },
  {
    id: 'loc-park',
    title: 'Любитель аттракционов',
    description: 'Подтверди визит в Парке аттракционов.',
    badgeId: BADGE_RIDE_FAN,
    placeTitle: 'Парк аттракционов',
  },
]

export type BonusOfferId = 'bonus-skin' | 'bonus-energy' | 'bonus-place'

export type BonusOffer = {
  id: BonusOfferId
  title: string
  description: string
  priceBonuses: number
  kind: 'skin' | 'energy' | 'place'
  /** One-shot unlock id stored in ownedItemIds / unlockedPlaceIds */
  unlockId?: string
  /** Energy grant for energy pack */
  energyAmount?: number
  /** When false, UI shows «Скоро» and never charges */
  available: boolean
  repeatable: boolean
}

/**
 * Bonus shop. Skin and place are marked unavailable until assets/catalog
 * entries are configured — exchange must not charge for them.
 */
export const BONUS_OFFERS: BonusOffer[] = [
  {
    id: 'bonus-skin',
    title: 'Скин для маскота',
    description: 'Отдельный скин для котёнка в гардеробе.',
    priceBonuses: 150,
    kind: 'skin',
    unlockId: 'bonus-mascot-skin',
    available: false,
    repeatable: false,
  },
  {
    id: 'bonus-energy',
    title: 'Энергия ×50',
    description: 'Пополнить энергию питомца. Максимум 100.',
    priceBonuses: ENERGY_PACK_BONUS_COST,
    kind: 'energy',
    energyAmount: ENERGY_PACK_PET_ENERGY,
    available: true,
    repeatable: true,
  },
  {
    id: 'bonus-place',
    title: 'Новая локация',
    description: 'Дополнительная точка на карте «Улыбки».',
    priceBonuses: 300,
    kind: 'place',
    unlockId: 'place-bonus-secret',
    available: false,
    repeatable: false,
  },
]
