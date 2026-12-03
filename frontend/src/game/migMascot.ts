/**
 * Mig mascot visuals — 720×920 PNG with transparency.
 * Use object-fit: contain; object-position: center bottom.
 *
 * Architecture (current + future):
 * - Outfit is resolved from wardrobe and NEVER swapped for emotion fallbacks.
 * - Anim state selects a frame inside the same outfit when available.
 * - Missing frames → same-outfit front PNG + CSS motion (`cssMotion`).
 * - Future: `sheet` (sprite atlas) and `layers` (body/clothing) without
 *   changing callers of `resolveMigVisual()`.
 */
import hoodieFront from '../assets/Mig-mascot/Turnaround/hoodie/01-front.png'
import schoolFront from '../assets/Mig-mascot/Turnaround/school/01-front.png'
import doctorFront from '../assets/Mig-mascot/Turnaround/doctor/01-front.png'
import streetFront from '../assets/Mig-mascot/Turnaround/street/01-front.png'
import poseWave from '../assets/Mig-mascot/Originals/wave.png'
import poseLaugh from '../assets/Mig-mascot/Originals/laugh.png'
import poseThink from '../assets/Mig-mascot/Originals/think.png'
import poseJump from '../assets/Mig-mascot/Originals/jump.png'
import poseSad from '../assets/Mig-mascot/Originals/sad.png'
import poseSchool from '../assets/Mig-mascot/Originals/school.png'
import poseDoctor from '../assets/Mig-mascot/Originals/doctor.png'
import poseStreet from '../assets/Mig-mascot/Originals/street.png'
import {
  AMUSEMENT_SET,
  CAFE_SET,
  CINEMA_SET,
  KYO_SHOP_SET,
  MUSEUM_SET,
  WARDROBE_CATALOG,
  type WardrobeSetId,
} from '../map/catalog'
import type { GameState } from './types'
import type { PetActivity } from './petActivity'

export type MigOutfitId = 'hoodie' | 'school' | 'doctor' | 'street'

/**
 * Logical presentation states (independent of wardrobe).
 * Prefer this over legacy pose ids.
 */
export type MigAnimState =
  | 'idle'
  | 'happy'
  | 'sad'
  | 'sleeping'
  | 'feeding'
  | 'washing'
  | 'playing'
  | 'cleaning'
  | 'petting'
  | 'thinking'

/** @deprecated use MigAnimState — kept for older call sites / docs. */
export type MigPoseId =
  | 'idle'
  | 'wave'
  | 'laugh'
  | 'think'
  | 'jump'
  | 'sad'
  | 'showcase'
  | 'sleeping'
  | 'feeding'
  | 'washing'
  | 'playing'
  | 'cleaning'
  | 'petting'
  | 'happy'
  | 'thinking'

/** Future sprite-sheet descriptor (not shipped yet). */
export type MigSpriteSheetRef = {
  url: string
  frame: number
  cols: number
  rows: number
  frameWidth: number
  frameHeight: number
}

/** Future layered render (body + clothing). */
export type MigLayerRefs = {
  body: string
  clothing?: string
  accessory?: string
}

export type MigVisualResolved = {
  outfit: MigOutfitId
  state: MigAnimState
  /** Always an image of the current outfit (never another costume). */
  src: string
  /**
   * True when we fell back to the outfit front PNG and motion should come
   * from CSS (breathing / bob / sleep tilt), not a dedicated emotion frame.
   */
  cssMotion: boolean
  /** Reserved for atlas playback. */
  sheet: MigSpriteSheetRef | null
  /** Reserved for independent body/clothing layers. */
  layers: MigLayerRefs | null
}

const OUTFIT_FRONT: Record<MigOutfitId, string> = {
  hoodie: hoodieFront,
  school: schoolFront,
  doctor: doctorFront,
  street: streetFront,
}

/**
 * Per-outfit emotion / action frames that exist on disk today.
 * Only hoodie has a full emotion set; other outfits have front (+ optional happy showcase).
 */
const OUTFIT_STATE_SRC: Record<
  MigOutfitId,
  Partial<Record<MigAnimState, string>>
> = {
  hoodie: {
    idle: hoodieFront,
    happy: poseLaugh,
    sad: poseSad,
    sleeping: hoodieFront,
    feeding: poseThink,
    washing: poseThink,
    playing: poseJump,
    cleaning: poseThink,
    petting: poseWave,
    thinking: poseThink,
  },
  school: {
    idle: schoolFront,
    happy: poseSchool,
    // remaining states → front + CSS
  },
  doctor: {
    idle: doctorFront,
    happy: poseDoctor,
  },
  street: {
    idle: streetFront,
    happy: poseStreet,
  },
}

const SET_TO_OUTFIT: Partial<Record<WardrobeSetId, MigOutfitId>> = {
  [CAFE_SET]: 'school',
  [MUSEUM_SET]: 'doctor',
  [KYO_SHOP_SET]: 'street',
  [AMUSEMENT_SET]: 'street',
  [CINEMA_SET]: 'street',
}

export const MIG_OUTFIT_LABEL: Record<MigOutfitId, string> = {
  hoodie: 'Зелёный худи',
  school: 'Школьная форма',
  doctor: 'Халат врача',
  street: 'Уличный образ',
}

/** Default hero / profile / map preview (hoodie wave — canonical front-facing Mig). */
export const MIG_HERO_SRC = poseWave

/** Canonical front reference for an outfit (visual baseline). */
export function migOutfitFront(outfit: MigOutfitId): string {
  return OUTFIT_FRONT[outfit]
}

export function resolveMigOutfit(state: GameState): MigOutfitId {
  const clothing = state.equippedClothingId
    ? WARDROBE_CATALOG[state.equippedClothingId]
    : null
  if (clothing) {
    return SET_TO_OUTFIT[clothing.setId] ?? 'hoodie'
  }
  const accessory = state.equippedAccessoryId
    ? WARDROBE_CATALOG[state.equippedAccessoryId]
    : null
  if (accessory) {
    return SET_TO_OUTFIT[accessory.setId] ?? 'hoodie'
  }
  return 'hoodie'
}

export type MigVisualInput = {
  outfit: MigOutfitId
  activity: PetActivity
  sleeping?: boolean
  /** Any need below threshold → sad idle. */
  lowNeeds?: boolean
  washPose?: 'scrub' | 'happy'
  cleanPose?: 'watch' | 'happy'
  hearts?: boolean
}

export function resolveMigAnimState(input: MigVisualInput): MigAnimState {
  const { activity, sleeping, lowNeeds, washPose, cleanPose, hearts } = input

  if (sleeping || activity.kind === 'sleeping') return 'sleeping'

  if (activity.kind === 'petting' || hearts) return 'petting'

  if (activity.kind === 'washing') {
    return washPose === 'happy' ? 'happy' : 'washing'
  }

  if (activity.kind === 'playing') {
    if (activity.phase === 'aim') return lowNeeds ? 'sad' : 'idle'
    return 'playing'
  }

  if (activity.kind === 'feeding') {
    if (activity.phase === 'aim') return lowNeeds ? 'sad' : 'thinking'
    return 'feeding'
  }

  if (activity.kind === 'cleaning') {
    if (cleanPose === 'happy') return 'happy'
    return activity.phase === 'done' ? 'happy' : 'cleaning'
  }

  if (activity.kind === 'heading_to_bed') return 'thinking'

  if (lowNeeds) return 'sad'
  return 'idle'
}

/**
 * Resolve image for outfit + anim state.
 * Never returns art from a different outfit.
 */
export function resolveMigVisual(input: MigVisualInput): MigVisualResolved {
  const outfit = input.outfit
  const state = resolveMigAnimState(input)
  const front = OUTFIT_FRONT[outfit]
  const dedicated = OUTFIT_STATE_SRC[outfit][state]
  const src = dedicated ?? front
  const cssMotion = dedicated === undefined || dedicated === front

  return {
    outfit,
    state,
    src,
    cssMotion,
    sheet: null,
    layers: null,
  }
}

export function resolveMigSrc(input: MigVisualInput): string {
  return resolveMigVisual(input).src
}

/**
 * Legacy pose resolver — maps to anim states / hoodie pose names.
 * Sleeping is no longer reported as `sad`.
 */
export function resolveMigPose(input: MigVisualInput): MigPoseId {
  const state = resolveMigAnimState(input)
  switch (state) {
    case 'petting':
      return 'wave'
    case 'happy':
      return 'laugh'
    case 'thinking':
      return 'think'
    case 'playing':
      return 'jump'
    case 'sad':
      return 'sad'
    case 'sleeping':
      return 'sleeping'
    case 'feeding':
      return 'feeding'
    case 'washing':
      return 'washing'
    case 'cleaning':
      return 'cleaning'
    case 'idle':
    default:
      return 'idle'
  }
}

export function migOutfitLabel(outfit: MigOutfitId): string {
  return MIG_OUTFIT_LABEL[outfit]
}

/**
 * Non-idle states lacking a dedicated PNG for the outfit
 * (runtime falls back to that outfit's front + CSS).
 */
export function listMissingOutfitStateArt(): Array<{
  outfit: MigOutfitId
  state: MigAnimState
}> {
  const states: MigAnimState[] = [
    'happy',
    'sad',
    'sleeping',
    'feeding',
    'washing',
    'playing',
    'cleaning',
    'petting',
    'thinking',
  ]
  const missing: Array<{ outfit: MigOutfitId; state: MigAnimState }> = []
  for (const outfit of Object.keys(OUTFIT_FRONT) as MigOutfitId[]) {
    const front = OUTFIT_FRONT[outfit]
    for (const state of states) {
      const src = OUTFIT_STATE_SRC[outfit][state]
      if (!src || src === front) missing.push({ outfit, state })
    }
  }
  return missing
}
