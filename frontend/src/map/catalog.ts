import { queryPlaces } from './placeQuery'
import type { MapFilterId, MapPlace, PlaceCategory } from './types'

export const FILTERS: Array<{ id: MapFilterId; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'school', label: 'Школы' },
  { id: 'museum', label: 'Музеи' },
  { id: 'cinema', label: 'Кинотеатры' },
  { id: 'park', label: 'Парки' },
  { id: 'cafe', label: 'Кафе' },
  { id: 'shop', label: 'Магазины' },
  { id: 'entertainment', label: 'Развлечения' },
]

export const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  school: 'Школа',
  museum: 'Музей',
  cinema: 'Кинотеатр',
  park: 'Парк',
  cafe: 'Кафе',
  shop: 'Магазин',
  entertainment: 'Развлекательный центр',
}

export const PROVENANCE_LABEL = {
  confirmed: 'Подтверждённая локация',
  demo: 'Точка',
} as const

export const BADGE_ANIME_FAN = 'badge-anime-fan'
export const BADGE_YOUNG_BARISTA = 'badge-young-barista'
export const BADGE_RIDE_FAN = 'badge-ride-fan'
export const BADGE_YOUNG_EXPLORER = 'badge-young-explorer'
export const BADGE_CINEMA_FAN = 'badge-cinema-fan'
export const BADGE_SCHOOL_LUNCH = 'badge-school-lunch'

export const OUTFIT_SHINOBI = 'outfit-shinobi-cloak'
export const ACCESSORY_FOX_MASK = 'accessory-fox-mask'
export const OUTFIT_BARISTA_APRON = 'outfit-barista-apron'
export const ACCESSORY_BARISTA_BERET = 'accessory-barista-beret'
export const OUTFIT_CAROUSEL_JACKET = 'outfit-carousel-jacket'
export const ACCESSORY_FERRIS_CAP = 'accessory-ferris-cap'
export const OUTFIT_MUSEUM_VEST = 'outfit-museum-vest'
export const ACCESSORY_MUSEUM_BADGE = 'accessory-museum-badge'
export const OUTFIT_CINEMA_JACKET = 'outfit-cinema-jacket'
export const ACCESSORY_STAR_BOWTIE = 'accessory-star-bowtie'

export const KYO_SHOP_SET = 'kyo-shop'
export const CAFE_SET = 'cafe-barista'
export const AMUSEMENT_SET = 'amusement-carousel'
export const MUSEUM_SET = 'museum-explorer'
export const CINEMA_SET = 'cinema-fan'

export type WardrobeSlot = 'clothing' | 'accessory'
export type WardrobeSetId =
  | typeof KYO_SHOP_SET
  | typeof CAFE_SET
  | typeof AMUSEMENT_SET
  | typeof MUSEUM_SET
  | typeof CINEMA_SET

export type WardrobeItem = {
  id: string
  title: string
  description: string
  slot: WardrobeSlot
  setId: WardrobeSetId
}

export const BADGE_CATALOG: Record<
  string,
  { id: string; title: string; description: string }
> = {
  [BADGE_ANIME_FAN]: {
    id: BADGE_ANIME_FAN,
    title: 'Аниме-фанат',
    description: 'Первая успешная оплата в Кио.',
  },
  [BADGE_YOUNG_BARISTA]: {
    id: BADGE_YOUNG_BARISTA,
    title: 'Юный бариста',
    description: 'Первая успешная оплата в Traveler’s Coffee.',
  },
  [BADGE_RIDE_FAN]: {
    id: BADGE_RIDE_FAN,
    title: 'Любитель аттракционов',
    description: 'Первая подтверждённая отметка в Парке аттракционов.',
  },
  [BADGE_YOUNG_EXPLORER]: {
    id: BADGE_YOUNG_EXPLORER,
    title: 'Юный исследователь',
    description: 'Первая подтверждённая отметка в музее.',
  },
  [BADGE_CINEMA_FAN]: {
    id: BADGE_CINEMA_FAN,
    title: 'Киноман',
    description: 'Первая успешная оплата в кинотеатре.',
  },
  [BADGE_SCHOOL_LUNCH]: {
    id: BADGE_SCHOOL_LUNCH,
    title: 'Школьный обед',
    description: 'Первая успешная оплата в школе № 26.',
  },
}

/** All equippable wardrobe items (any location). */
export const WARDROBE_CATALOG: Record<string, WardrobeItem> = {
  [OUTFIT_SHINOBI]: {
    id: OUTFIT_SHINOBI,
    title: 'Плащ шиноби',
    description: 'Одежда из набора Кио.',
    slot: 'clothing',
    setId: KYO_SHOP_SET,
  },
  [ACCESSORY_FOX_MASK]: {
    id: ACCESSORY_FOX_MASK,
    title: 'Лисья маска',
    description: 'Аксессуар из набора Кио.',
    slot: 'accessory',
    setId: KYO_SHOP_SET,
  },
  [OUTFIT_BARISTA_APRON]: {
    id: OUTFIT_BARISTA_APRON,
    title: 'Фартук бариста',
    description: 'Одежда из набора «Бариста».',
    slot: 'clothing',
    setId: CAFE_SET,
  },
  [ACCESSORY_BARISTA_BERET]: {
    id: ACCESSORY_BARISTA_BERET,
    title: 'Берет бариста',
    description: 'Аксессуар из набора «Бариста».',
    slot: 'accessory',
    setId: CAFE_SET,
  },
  [OUTFIT_CAROUSEL_JACKET]: {
    id: OUTFIT_CAROUSEL_JACKET,
    title: 'Куртка Карусель',
    description: 'Одежда из набора «Карусель».',
    slot: 'clothing',
    setId: AMUSEMENT_SET,
  },
  [ACCESSORY_FERRIS_CAP]: {
    id: ACCESSORY_FERRIS_CAP,
    title: 'Кепка с колесом обозрения',
    description: 'Аксессуар из набора «Карусель».',
    slot: 'accessory',
    setId: AMUSEMENT_SET,
  },
  [OUTFIT_MUSEUM_VEST]: {
    id: OUTFIT_MUSEUM_VEST,
    title: 'Жилет исследователя',
    description: 'Одежда из музейного набора.',
    slot: 'clothing',
    setId: MUSEUM_SET,
  },
  [ACCESSORY_MUSEUM_BADGE]: {
    id: ACCESSORY_MUSEUM_BADGE,
    title: 'Значок музея',
    description: 'Аксессуар из музейного набора.',
    slot: 'accessory',
    setId: MUSEUM_SET,
  },
  [OUTFIT_CINEMA_JACKET]: {
    id: OUTFIT_CINEMA_JACKET,
    title: 'Пиджак киномана',
    description: 'Одежда из набора кинотеатра.',
    slot: 'clothing',
    setId: CINEMA_SET,
  },
  [ACCESSORY_STAR_BOWTIE]: {
    id: ACCESSORY_STAR_BOWTIE,
    title: 'Бабочка',
    description: 'Аксессуар из набора кинотеатра.',
    slot: 'accessory',
    setId: CINEMA_SET,
  },
}

/** @deprecated alias — prefer WARDROBE_CATALOG */
export const OUTFIT_CATALOG = WARDROBE_CATALOG

/**
 * Place catalog for Yakutsk. Coordinates are [longitude, latitude] via
 * separate fields — callers must pass [longitude, latitude] to MapGL.
 */
export const TERMINAL_CATALOG: MapPlace[] = [
  {
    placeId: 'place-school-1',
    terminalId: 'term-school-1',
    category: 'school',
    title: 'Школа № 26',
    address: 'ул. Ярославского, 21, Якутск',
    longitude: 129.740102,
    latitude: 62.027992,
    terminalStatus: 'available',
    provenance: 'confirmed',
    regionId: 'yakutsk',
    badgeId: BADGE_SCHOOL_LUNCH,
    outfitId: null,
    rewardRule: {
      kind: 'first_purchase',
      badgeId: BADGE_SCHOOL_LUNCH,
      unlockItemIds: [],
      unlockTitle: 'Оплата в школе прошла! Значок «Школьный обед»',
    },
    rewardPreview: 'Значок «Школьный обед»',
    qualifyingAction: 'Оплата улыбкой',
    directionsUrl: 'https://2gis.ru/yakutsk/firm/7037402698762895',
  },
  {
    placeId: 'place-park-1',
    terminalId: 'term-park-1',
    category: 'park',
    title: 'Парк аттракционов',
    address: 'ул. Лермонтова, 64/2, Якутск (у стадиона «Туймаада»)',
    longitude: 129.71245,
    latitude: 62.036436,
    terminalStatus: 'available',
    provenance: 'confirmed',
    regionId: 'yakutsk',
    badgeId: BADGE_RIDE_FAN,
    outfitId: OUTFIT_CAROUSEL_JACKET,
    rewardRule: {
      kind: 'verified_visit',
      badgeId: BADGE_RIDE_FAN,
      unlockItemIds: [OUTFIT_CAROUSEL_JACKET, ACCESSORY_FERRIS_CAP],
      unlockTitle: 'Новый образ «Карусель»',
    },
    rewardPreview: 'Значок «Любитель аттракционов», куртка и кепка',
    qualifyingAction: 'Отметка посещения',
    directionsUrl: 'https://2gis.ru/yakutsk/firm/7037402698753154',
  },
  {
    placeId: 'place-museum-1',
    terminalId: 'term-museum-1',
    category: 'museum',
    title: 'Музей истории Якутии',
    address: 'пр. Ленина, 5/2, Якутск',
    longitude: 129.74635,
    latitude: 62.03048,
    terminalStatus: 'available',
    provenance: 'confirmed',
    regionId: 'yakutsk',
    badgeId: BADGE_YOUNG_EXPLORER,
    outfitId: OUTFIT_MUSEUM_VEST,
    rewardRule: {
      kind: 'verified_visit',
      badgeId: BADGE_YOUNG_EXPLORER,
      unlockItemIds: [OUTFIT_MUSEUM_VEST, ACCESSORY_MUSEUM_BADGE],
      unlockTitle: 'Новый образ «Юный исследователь»',
    },
    rewardPreview: 'Значок «Юный исследователь» и музейный костюм',
    qualifyingAction: 'Отметка посещения',
    directionsUrl: 'https://2gis.ru/yakutsk/geo/129.74635%2C62.03048',
  },
  {
    placeId: 'place-cinema-1',
    terminalId: 'term-cinema-1',
    category: 'cinema',
    title: 'Кинотеатр «Центральный»',
    address: 'пр. Ленина, 12, Якутск',
    longitude: 129.738414,
    latitude: 62.031065,
    terminalStatus: 'available',
    provenance: 'confirmed',
    regionId: 'yakutsk',
    badgeId: BADGE_CINEMA_FAN,
    outfitId: OUTFIT_CINEMA_JACKET,
    rewardRule: {
      kind: 'first_purchase',
      badgeId: BADGE_CINEMA_FAN,
      unlockItemIds: [OUTFIT_CINEMA_JACKET, ACCESSORY_STAR_BOWTIE],
      unlockTitle: 'Новый образ «Киноман»',
    },
    rewardPreview: 'Значок «Киноман», пиджак и бабочка',
    qualifyingAction: 'Оплата улыбкой',
    directionsUrl: 'https://2gis.ru/yakutsk/geo/129.738414%2C62.031065',
  },
  {
    placeId: 'place-kyo-1',
    terminalId: 'term-kyo-1',
    category: 'shop',
    title: 'Кио',
    address: 'ул. Ярославского, 19, Якутск',
    longitude: 129.73633,
    latitude: 62.02774,
    terminalStatus: 'available',
    provenance: 'demo',
    regionId: 'yakutsk',
    badgeId: BADGE_ANIME_FAN,
    outfitId: OUTFIT_SHINOBI,
    rewardRule: {
      kind: 'first_purchase',
      badgeId: BADGE_ANIME_FAN,
      unlockItemIds: [OUTFIT_SHINOBI, ACCESSORY_FOX_MASK],
      unlockTitle: 'Новый образ от магазина',
    },
    rewardPreview: 'Плащ шиноби и лисья маска',
    qualifyingAction: 'Оплата улыбкой',
    directionsUrl: 'https://2gis.ru/yakutsk/firm/7037402698770502',
  },
  {
    placeId: 'place-partner-cafe',
    terminalId: 'term-partner-cafe',
    category: 'cafe',
    title: 'Traveler’s Coffee',
    address: 'пр. Ленина, 6/1, Якутск',
    longitude: 129.74715,
    latitude: 62.03312,
    terminalStatus: 'available',
    provenance: 'demo',
    regionId: 'yakutsk',
    badgeId: BADGE_YOUNG_BARISTA,
    outfitId: OUTFIT_BARISTA_APRON,
    rewardRule: {
      kind: 'first_purchase',
      badgeId: BADGE_YOUNG_BARISTA,
      unlockItemIds: [OUTFIT_BARISTA_APRON, ACCESSORY_BARISTA_BERET],
      unlockTitle: 'Новый образ «Бариста»',
    },
    rewardPreview: 'Значок «Юный бариста», фартук и берет',
    qualifyingAction: 'Оплата улыбкой',
    directionsUrl: 'https://2gis.ru/yakutsk/firm/70000001007298644',
  },
  {
    placeId: 'place-demo-mall-1',
    terminalId: 'term-demo-mall-1',
    category: 'entertainment',
    title: 'Центр «Улыбка Plaza»',
    address: 'Якутск',
    longitude: 129.7285,
    latitude: 62.0352,
    terminalStatus: 'maintenance',
    provenance: 'demo',
    regionId: 'yakutsk',
    badgeId: null,
    outfitId: null,
    rewardRule: { kind: 'none' },
    rewardPreview: 'Скоро здесь будут награды',
    qualifyingAction: 'Недоступно',
  },
]

export function filterPlaces(
  filter: MapFilterId,
  places: MapPlace[] = TERMINAL_CATALOG,
): MapPlace[] {
  return queryPlaces(places, { category: filter })
}

export function getPlaceById(placeId: string): MapPlace | undefined {
  return TERMINAL_CATALOG.find((p) => p.placeId === placeId)
}

export function toLngLat(place: MapPlace): [number, number] {
  return [place.longitude, place.latitude]
}
