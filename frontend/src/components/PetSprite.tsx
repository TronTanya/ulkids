import type { PointerEventHandler } from 'react'
import type { PetActivity } from '../game/petActivity'
import {
  resolveMigVisual,
  type MigOutfitId,
} from '../game/migMascot'
import type {
  CleanPose,
  FeedFrame,
  FoamSpot,
  PlayFrame,
  SleepFrame,
  StrokeFrame,
  WashPose,
} from '../game/usePetRoom'

type PetSpriteProps = {
  activity: PetActivity
  sleeping?: boolean
  /** Any pet need below threshold → sad face when idle. */
  lowNeeds?: boolean
  facing?: 1 | -1
  hearts?: boolean
  foamSpots?: FoamSpot[]
  strokeFrame?: StrokeFrame
  sleepFrame?: SleepFrame
  playFrame?: PlayFrame
  feedFrame?: FeedFrame
  cleanPose?: CleanPose
  washPose?: WashPose
  /** Mig-mascot outfit folder — locked for the whole presentation. */
  outfit?: MigOutfitId
  onPointerDown?: PointerEventHandler<HTMLButtonElement>
  onPointerMove?: PointerEventHandler<HTMLButtonElement>
  onPointerUp?: PointerEventHandler<HTMLButtonElement>
  onPointerCancel?: PointerEventHandler<HTMLButtonElement>
}

/**
 * Centered Talking-Tom style mascot.
 * Outfit is fixed by wardrobe; emotions use same-outfit art or CSS motion.
 */
export function PetSprite({
  activity,
  sleeping = false,
  lowNeeds = false,
  facing = 1,
  hearts = false,
  foamSpots = [],
  strokeFrame = 1,
  sleepFrame = 1,
  playFrame = 1,
  feedFrame = 1,
  cleanPose = 'watch',
  washPose = 'scrub',
  outfit = 'hoodie',
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: PetSpriteProps) {
  const visual = resolveMigVisual({
    outfit,
    activity,
    sleeping,
    lowNeeds,
    washPose,
    cleanPose,
    hearts,
  })

  const kind = sleeping ? 'sleeping' : activity.kind

  const intensity =
    visual.state === 'petting'
      ? strokeFrame
      : visual.state === 'sleeping'
        ? sleepFrame
        : visual.state === 'playing'
          ? playFrame
          : visual.state === 'feeding'
            ? feedFrame
            : 1

  const label =
    visual.state === 'sleeping'
      ? 'Котёнок Улыбка спит'
      : visual.state === 'sad'
        ? 'Котёнок Улыбка грустит'
        : visual.state === 'washing'
          ? 'Котёнок Улыбка — режим мытья'
          : visual.state === 'playing'
            ? 'Котёнок Улыбка — играем'
            : visual.state === 'feeding'
              ? 'Котёнок Улыбка — кушаем'
              : visual.state === 'cleaning'
                ? 'Котёнок Улыбка — убираем'
                : visual.state === 'petting'
                  ? 'Котёнок Улыбка — гладим'
                  : visual.state === 'thinking'
                    ? 'Котёнок Улыбка думает'
                    : visual.state === 'happy'
                      ? 'Котёнок Улыбка радуется'
                      : 'Котёнок Улыбка'

  return (
    <button
      type="button"
      className={[
        'pet-sprite',
        `pet-sprite--${kind}`,
        `pet-sprite--anim-${visual.state}`,
        visual.cssMotion ? 'pet-sprite--css-motion' : '',
        facing < 0 ? 'is-flipped' : '',
        sleeping || kind === 'sleeping' || visual.state === 'sleeping'
          ? 'is-sleeping'
          : '',
        hearts ? 'has-hearts' : '',
        foamSpots.length > 0 ? 'has-foam' : '',
        washPose === 'happy' ? 'is-wash-happy' : '',
        `pet-sprite--intensity-${intensity}`,
      ]
        .filter(Boolean)
        .join(' ')}
      data-outfit={visual.outfit}
      data-anim={visual.state}
      aria-label={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      style={{ touchAction: 'none' }}
    >
      <span className="pet-sprite__visual">
        <img
          key={visual.src}
          className="pet-sprite__mig"
          src={visual.src}
          alt=""
          draggable={false}
          decoding="async"
        />
      </span>
      {(sleeping || kind === 'sleeping' || visual.state === 'sleeping') && (
        <span className="pet-sprite__zzz" aria-hidden="true">
          Zzz
        </span>
      )}
      {hearts ? (
        <span className="pet-sprite__hearts" aria-hidden="true">
          💕
        </span>
      ) : null}
      {foamSpots.map((spot) => (
        <span
          key={spot.id}
          className="pet-sprite__foam-spot"
          style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
          aria-hidden="true"
        />
      ))}
    </button>
  )
}
