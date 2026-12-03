import { useEffect, useRef, useState, type RefObject } from 'react'
import { AppHeader } from '../components/AppHeader'
import { CareActions } from '../components/CareActions'
import { PetStats } from '../components/PetStats'
import { ResourceBar } from '../components/ResourceBar'
import { RoomScene } from '../components/RoomScene'
import { StatsDialog } from '../components/StatsDialog'
import type { CareActionId } from '../components/CareActionButton'
import type { GameController } from '../game/useGameState'
import { usePetRoom } from '../game/usePetRoom'
import { hasLowNeeds } from '../game/stats'
import { resolveIdleLook } from '../map/wardrobe'
import './PetScreen.css'

type PetScreenProps = {
  game: GameController
  onOpenProfile: (opener?: HTMLElement | null) => void
  onOpenTask: (opener?: HTMLElement | null) => void
  onOpenShop: (opener?: HTMLElement | null) => void
  onStatusChange?: (message: string) => void
  bonusesPlusRef?: RefObject<HTMLButtonElement | null>
  shopRef?: RefObject<HTMLButtonElement | null>
  avatarRef?: RefObject<HTMLButtonElement | null>
}

export function PetScreen({
  game,
  onOpenProfile,
  onOpenTask,
  onOpenShop,
  onStatusChange,
  bonusesPlusRef,
  shopRef,
  avatarRef,
}: PetScreenProps) {
  const {
    state,
    speech,
    status,
    xpProgress,
    unavailableIds,
    sleeping,
    sleepLabel,
    handleCareAction,
    getBlockReason,
    wakePet,
    setReactionSpeech,
    confirmWash,
    confirmPlay,
    confirmFeed,
    confirmClean,
    confirmSleep,
    tapPet,
    claimFreePetEnergy,
  } = game

  const idleLook = resolveIdleLook(state)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const levelReturnRef = useRef<HTMLElement | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)
  const freeEnergyTried = useRef(false)

  // Бесплатное восстановление энергии без покупок (1 раз/сутки), если запас низкий.
  useEffect(() => {
    if (freeEnergyTried.current) return
    if (state.pet.energy > 20) return
    freeEnergyTried.current = true
    const result = claimFreePetEnergy()
    if (result.ok) onStatusChange?.(result.message)
  }, [state.pet.energy, claimFreePetEnergy, onStatusChange])

  const room = usePetRoom({
    sleeping,
    stageRef,
    onTapReaction: tapPet,
    onPetSpeech: setReactionSpeech,
    onWashComplete: confirmWash,
    onPlayComplete: confirmPlay,
    onFeedComplete: confirmFeed,
    onCleanComplete: confirmClean,
    onSleepArrive: confirmSleep,
  })

  useEffect(() => {
    onStatusChange?.(status || speech)
  }, [status, speech, onStatusChange])

  const onCareAction = (id: CareActionId) => {
    if (
      room.activity.kind === 'washing' ||
      room.activity.kind === 'playing' ||
      room.activity.kind === 'feeding' ||
      room.activity.kind === 'cleaning' ||
      room.activity.kind === 'heading_to_bed'
    ) {
      setReactionSpeech('Сейчас заняты — подождите')
      return
    }

    // Не запускаем анимацию, если энергии недостаточно для её завершения.
    // Проверка для ВСЕХ действий происходит до пробуждения питомца.
    const reason = getBlockReason(id)
    if (reason) {
      setReactionSpeech(reason)
      return
    }

    if (id === 'feed') {
      wakePet()
      room.startFeeding()
      return
    }
    if (id === 'wash') {
      wakePet()
      room.startWashing()
      return
    }
    if (id === 'play') {
      wakePet()
      room.startPlaying()
      return
    }
    if (id === 'clean') {
      wakePet()
      room.startCleaning()
      return
    }
    if (id === 'sleep') {
      room.goToBed()
      return
    }
    handleCareAction(id)
  }

  const busyIds: CareActionId[] =
    room.activity.kind === 'washing' ||
    room.activity.kind === 'playing' ||
    room.activity.kind === 'feeding' ||
    room.activity.kind === 'cleaning' ||
    room.activity.kind === 'heading_to_bed'
      ? ['feed', 'wash', 'play', 'sleep', 'clean']
      : room.activity.kind === 'petting'
        ? ['feed', 'wash', 'sleep', 'play', 'clean']
        : []

  const banner = resolveBanner({
    sleeping,
    sleepLabel,
    status,
    hunger: state.pet.hunger,
    energy: state.pet.energy,
    mood: state.pet.mood,
  })

  return (
    <div className="pet-screen">
      <AppHeader
        avatarRef={avatarRef}
        onProfileClick={() => onOpenProfile(avatarRef?.current ?? null)}
      />
      <ResourceBar
        level={state.level}
        xpProgress={xpProgress}
        bonuses={state.bonuses}
        bonusesPlusRef={bonusesPlusRef}
        shopRef={shopRef}
        onLevelClick={() => {
          levelReturnRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null
          setStatsOpen(true)
        }}
        onBonusesPlus={() => onOpenTask(bonusesPlusRef?.current ?? null)}
        onShop={() => onOpenShop(shopRef?.current ?? null)}
      />
      <RoomScene
        sleeping={sleeping}
        sleepLabel={sleepLabel}
        lowNeeds={hasLowNeeds(state.pet)}
        room={room}
        stageRef={stageRef}
        outfit={idleLook.outfit}
        speech={speech}
      />
      <PetStats
        hunger={state.pet.hunger}
        energy={state.pet.energy}
        mood={state.pet.mood}
      />
      {banner ? (
        <p
          className={`pet-banner pet-banner--${banner.tone}`}
          role="status"
        >
          <span className="pet-banner__icon" aria-hidden="true">
            {banner.icon}
          </span>
          <span className="pet-banner__text">{banner.text}</span>
        </p>
      ) : null}
      <CareActions
        highlightId={banner?.action}
        disabledIds={busyIds}
        unavailableIds={unavailableIds}
        onAction={onCareAction}
      />
      <StatsDialog
        open={statsOpen}
        state={state}
        onClose={() => setStatsOpen(false)}
        returnFocusRef={levelReturnRef}
      />
    </div>
  )
}

type Banner = {
  tone: 'sleep' | 'warn' | 'ok'
  icon: string
  text: string
  action?: CareActionId
}

const LOW = 25

/** One contextual line under the stats: sleep timer, a low need, or the last result. */
function resolveBanner(input: {
  sleeping: boolean
  sleepLabel: string | null
  status: string
  hunger: number
  energy: number
  mood: number
}): Banner | null {
  if (input.sleeping) {
    return {
      tone: 'sleep',
      icon: '☾',
      text: input.sleepLabel
        ? `Сберкот спит • проснётся через ${input.sleepLabel}`
        : 'Сберкот спит',
    }
  }
  if (input.status) return { tone: 'ok', icon: '✓', text: input.status }
  if (input.hunger <= LOW) {
    return {
      tone: 'warn',
      icon: '❤',
      text: 'Сытость низкая — нажми «Покормить»',
      action: 'feed',
    }
  }
  if (input.energy <= LOW) {
    return {
      tone: 'warn',
      icon: '⚡',
      text: 'Энергия низкая — нажми «Уложить спать»',
      action: 'sleep',
    }
  }
  if (input.mood <= LOW) {
    return {
      tone: 'warn',
      icon: '☺',
      text: 'Настроение низкое — нажми «Поиграть»',
      action: 'play',
    }
  }
  return null
}
