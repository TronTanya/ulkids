import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { listAchievements } from './achievements'
import {
  getCareBlockReason,
  isCareActionKind,
} from './careActions'
import {
  BRIEF_SPEECH_MS,
  TAP_SPEECH_AWAKE,
  TAP_SPEECH_SLEEP,
  resolveDialogue,
} from './dialogue'
import {
  runGameCommand,
  type EngineApplyResult,
  type GameCommand,
} from './engine'
import type { GameEvent } from './events'
import { createDebouncedSaver, bootstrapGameState } from './persist'
import {
  formatSleepRemaining,
  isPetSleeping,
  sleepRemainingMs,
} from './sleep'
import { carePercent } from './stats'
import { isTaskCompleted } from './task'
import type { CareActionKind, GameState } from './types'
import type { MapPlace } from '../map/types'
import type { PaymentOutcome, RewardActionResult } from '../map/rewards'
import type { ExchangeResult } from '../rewards/exchange'
import type { BonusOfferId } from '../rewards/catalog'
import type { HomePaymentResult } from '../home/smilePayment'
import { xpProgress } from './xp'

export type { CareActionKind }

export type PetAnim = 'idle' | 'tap' | 'care' | 'sleep'

type UiState = {
  brief: string | null
  status: string
  anim: PetAnim
  now: number
}

type UiAction =
  | { type: 'SET_NOW'; now: number }
  | { type: 'SET_STATUS'; status: string }
  | { type: 'SHOW_BRIEF'; text: string; anim: PetAnim }
  | { type: 'CLEAR_BRIEF' }
  | { type: 'SET_ANIM'; anim: PetAnim }
  | { type: 'SLEEP_UI'; speech: string }

function uiReducer(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case 'SET_NOW':
      return state.now === action.now ? state : { ...state, now: action.now }
    case 'SET_STATUS':
      return state.status === action.status
        ? state
        : { ...state, status: action.status }
    case 'SHOW_BRIEF':
      return {
        ...state,
        brief: action.text,
        status: '',
        anim: action.anim,
      }
    case 'CLEAR_BRIEF':
      return state.brief === null ? state : { ...state, brief: null }
    case 'SET_ANIM':
      return state.anim === action.anim ? state : { ...state, anim: action.anim }
    case 'SLEEP_UI':
      return {
        ...state,
        brief: action.speech,
        status: '',
        anim: 'sleep',
      }
    default:
      return state
  }
}

/**
 * Game controller: pure engine commits + UI/effects shell.
 * Public method signatures preserved for screens.
 */
export function useGameState() {
  const boot = useMemo(() => {
    const now = Date.now()
    return { ...bootstrapGameState(now), now }
  }, [])
  const [state, setState] = useState<GameState>(boot.state)
  const [ui, dispatchUi] = useReducer(uiReducer, {
    brief: null,
    status: boot.error ? 'Сохранение восстановлено' : '',
    anim: 'idle' as PetAnim,
    now: boot.now,
  })

  const stateRef = useRef(state)
  const rewardLockUntil = useRef(0)
  const briefTimer = useRef<number | null>(null)
  const animTimer = useRef<number | null>(null)
  const saverRef = useRef(createDebouncedSaver())
  const lastEventsRef = useRef<GameEvent[]>([])

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const clearBriefTimers = useCallback(() => {
    if (briefTimer.current !== null) {
      window.clearTimeout(briefTimer.current)
      briefTimer.current = null
    }
    if (animTimer.current !== null) {
      window.clearTimeout(animTimer.current)
      animTimer.current = null
    }
  }, [])

  const showBrief = useCallback(
    (text: string, nextAnim: PetAnim) => {
      clearBriefTimers()
      dispatchUi({ type: 'SHOW_BRIEF', text, anim: nextAnim })
      animTimer.current = window.setTimeout(() => {
        dispatchUi({
          type: 'SET_ANIM',
          anim: nextAnim === 'sleep' ? 'sleep' : 'idle',
        })
      }, 700)
      briefTimer.current = window.setTimeout(() => {
        dispatchUi({ type: 'CLEAR_BRIEF' })
        briefTimer.current = null
      }, BRIEF_SPEECH_MS)
    },
    [clearBriefTimers],
  )

  const applyUiForCommand = useCallback(
    (command: GameCommand, result: EngineApplyResult) => {
      lastEventsRef.current = result.events

      if (command.type === 'CARE') {
        if (!result.ok) {
          dispatchUi({ type: 'SET_STATUS', status: result.message })
          return
        }
        if (command.kind === 'sleep') {
          clearBriefTimers()
          dispatchUi({ type: 'SLEEP_UI', speech: result.message })
          return
        }
        showBrief(result.message, 'care')
        return
      }

      if (command.type === 'TAP') {
        if (result.speech === 'sleep') {
          showBrief(TAP_SPEECH_SLEEP, 'sleep')
        } else if (result.speech === 'tap') {
          showBrief(TAP_SPEECH_AWAKE, 'tap')
        }
        return
      }

      if (
        command.type === 'CLAIM_FREE_ENERGY' ||
        command.type === 'DEMO_BONUS_TOP_UP'
      ) {
        if (result.message) {
          dispatchUi({ type: 'SET_STATUS', status: result.message })
        }
      }
    },
    [clearBriefTimers, showBrief],
  )

  /**
   * Synchronous commit: compute from stateRef, then publish.
   * Return value never depends on React flushing setState.
   */
  const commit = useCallback(
    (command: GameCommand): EngineApplyResult => {
      const t = Date.now()
      dispatchUi({ type: 'SET_NOW', now: t })
      const result = runGameCommand(stateRef.current, command, t, {
        rewardLockUntil: rewardLockUntil.current,
      })
      rewardLockUntil.current = result.rewardLockUntil
      stateRef.current = result.state
      setState(result.state)
      applyUiForCommand(command, result)
      return result
    },
    [applyUiForCommand],
  )

  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  }, [commit])

  // Debounced persistence; flush on hide / unmount.
  useEffect(() => {
    saverRef.current.schedule(state)
  }, [state])

  useEffect(() => {
    const saver = saverRef.current
    const flush = () => {
      saver.flush()
    }
    const tick = () => {
      commitRef.current({ type: 'TIME_TICK' })
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
      if (document.visibilityState === 'visible') tick()
    }
    const onPageHide = () => flush()
    const onFocus = () => tick()

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('focus', onFocus)

    let removeCapListener: (() => void) | undefined
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) tick()
        else flush()
      }).then((handle) => {
        removeCapListener = () => {
          void handle.remove()
        }
      })
    }

    const id = window.setInterval(tick, 1000)

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('focus', onFocus)
      removeCapListener?.()
      clearBriefTimers()
      flush()
      saver.cancel()
    }
  }, [clearBriefTimers])

  const performCare = useCallback(
    (kind: CareActionKind) => {
      commit({ type: 'CARE', kind })
    },
    [commit],
  )

  const handleCareAction = useCallback(
    (id: string) => {
      if (!isCareActionKind(id)) return
      performCare(id)
    },
    [performCare],
  )

  const getBlockReason = useCallback(
    (id: string) => {
      if (!isCareActionKind(id)) return 'Недоступно'
      return getCareBlockReason(stateRef.current, id, Date.now())
    },
    [],
  )

  const wakePet = useCallback(() => {
    commit({ type: 'WAKE' })
  }, [commit])

  const setReactionSpeech = useCallback(
    (text: string) => {
      showBrief(text, 'tap')
    },
    [showBrief],
  )

  const confirmCare = useCallback(
    (kind: Exclude<CareActionKind, 'sleep'>) => {
      const result = commit({ type: 'CARE', kind })
      if (!result.ok) {
        return { ok: false as const, message: result.message }
      }
      return { ok: true as const, message: result.message }
    },
    [commit],
  )

  const confirmWash = useCallback(() => confirmCare('wash'), [confirmCare])
  const confirmPlay = useCallback(() => confirmCare('play'), [confirmCare])
  const confirmFeed = useCallback(() => confirmCare('feed'), [confirmCare])
  const confirmClean = useCallback(() => confirmCare('clean'), [confirmCare])

  const confirmSleep = useCallback(() => {
    const result = commit({ type: 'CARE', kind: 'sleep' })
    if (!result.ok) {
      return { ok: false as const, message: result.message }
    }
    return { ok: true as const, message: result.message }
  }, [commit])

  const tapPet = useCallback(() => {
    commit({ type: 'TAP' })
  }, [commit])

  const submitTask = useCallback(
    (questionId: string, optionId: string) => {
      const result = commit({ type: 'TASK', questionId, optionId })
      return {
        ok: Boolean(result.correct),
        message: result.message,
        canRetry: Boolean(result.canRetry),
      }
    },
    [commit],
  )

  const submitEducationScenario = useCallback(
    (lessonId: string, endingNodeId: string) => {
      const result = commit({
        type: 'EDUCATION_SCENARIO',
        lessonId,
        endingNodeId,
      })
      return {
        ok: Boolean(result.correct),
        message: result.message,
        canRetry: Boolean(result.canRetry),
      }
    },
    [commit],
  )

  const buyToy = useCallback(() => {
    const result = commit({ type: 'BUY_TOY' })
    return { ok: result.ok, message: result.message }
  }, [commit])

  const topUpEnergy = useCallback(() => {
    const result = commit({ type: 'DEMO_BONUS_TOP_UP' })
    return { message: result.message }
  }, [commit])

  const claimFreePetEnergy = useCallback((): {
    ok: boolean
    message: string
  } => {
    const result = commit({ type: 'CLAIM_FREE_ENERGY' })
    return { ok: result.ok, message: result.message }
  }, [commit])

  const completePlacePurchase = useCallback(
    (place: MapPlace, outcome: PaymentOutcome, transactionId: string) => {
      const result = commit({
        type: 'PLACE_PURCHASE',
        place,
        outcome,
        transactionId,
      })
      if (result.ok) {
        return {
          ok: true as const,
          state: result.state,
          message: result.message,
        }
      }
      return {
        ok: false as const,
        state: result.state,
        reason: result.message,
      }
    },
    [commit],
  )

  const completeHomePayment = useCallback(
    (
      outcome: PaymentOutcome,
      transactionId: string,
    ): HomePaymentResult => {
      const result = commit({
        type: 'HOME_PAYMENT',
        outcome,
        transactionId,
      })
      if (!result.ok) {
        return {
          ok: false,
          state: result.state,
          reason: result.message,
          declined: result.declined,
          canceled: result.canceled,
          failed: result.failed,
        }
      }
      return {
        ok: true,
        state: result.state,
        message: result.message,
        energyGranted: result.energyGranted ?? 0,
        energyLabel: result.energyLabel ?? '',
        purchase: result.purchase!,
      }
    },
    [commit],
  )

  const completeHomePaymentMode = useCallback(
    (mode: import('../services/payment').DemoSettlementMode, transactionId: string): HomePaymentResult => {
      const result = commit({
        type: 'HOME_PAYMENT_MODE',
        mode,
        transactionId,
      })
      if (!result.ok) {
        return {
          ok: false,
          state: result.state,
          reason: result.message,
          declined: result.declined,
          canceled: result.canceled,
          failed: result.failed,
        }
      }
      return {
        ok: true,
        state: result.state,
        message: result.message,
        energyGranted: result.energyGranted ?? 0,
        energyLabel: result.energyLabel ?? '',
        purchase: result.purchase!,
      }
    },
    [commit],
  )

  const applyPayment = useCallback((transactionId: string) => {
    const result = commit({ type: 'APPLY_PAYMENT', transactionId })
    if (result.ok) {
      return {
        ok: true as const,
        state: result.state,
        message: result.message,
        energyLabel: result.energyLabel ?? '',
        purchase: result.purchase,
      }
    }
    return {
      ok: false as const,
      state: result.state,
      reason: result.message,
    }
  }, [commit])

  const completeVerifiedVisit = useCallback(
    (place: MapPlace, eventId: string): RewardActionResult => {
      const result = commit({ type: 'VERIFIED_VISIT', place, eventId })
      if (result.ok) {
        return {
          ok: true,
          state: result.state,
          message: result.message,
        }
      }
      return {
        ok: false,
        state: result.state,
        reason: result.message,
      }
    },
    [commit],
  )

  const wearOutfit = useCallback(
    (itemId: string): RewardActionResult => {
      const result = commit({ type: 'WEAR_OUTFIT', itemId })
      if (result.ok) {
        return {
          ok: true,
          state: result.state,
          message: result.message,
        }
      }
      return {
        ok: false,
        state: result.state,
        reason: result.message,
      }
    },
    [commit],
  )

  const clearOutfit = useCallback(
    (itemId?: string | null) => {
      commit({ type: 'CLEAR_OUTFIT', itemId })
    },
    [commit],
  )

  const exchangeBonus = useCallback(
    (offerId: BonusOfferId): ExchangeResult => {
      const result = commit({ type: 'EXCHANGE', offerId })
      if (result.ok) {
        return {
          ok: true,
          state: result.state,
          message: result.message,
        }
      }
      return {
        ok: false,
        state: result.state,
        reason: result.message,
      }
    },
    [commit],
  )

  /** Idempotent bonus grant for a finished family quest. */
  const grantFamilyReward = useCallback(
    (eventId: string, bonuses: number, label: string) =>
      commit({ type: 'FAMILY_REWARD', eventId, bonuses, label }).ok,
    [commit],
  )

  const careKinds: CareActionKind[] = [
    'feed',
    'wash',
    'play',
    'clean',
    'sleep',
  ]
  const unavailableIds = careKinds.filter(
    (kind) => getCareBlockReason(state, kind, ui.now) !== null,
  )

  const sleeping = isPetSleeping(state, ui.now)
  const speech = resolveDialogue({
    isSleeping: sleeping,
    brief: sleeping ? null : ui.brief,
    pet: state.pet,
  })
  const sleepLeft = sleepRemainingMs(state, ui.now)

  return {
    state,
    speech,
    status: ui.status,
    care: carePercent(state.pet),
    xpProgress: xpProgress(state),
    unavailableIds,
    sleeping,
    sleepLabel: sleeping ? formatSleepRemaining(sleepLeft) : null,
    anim: sleeping ? ('sleep' as PetAnim) : ui.anim,
    hasTaskDot: !isTaskCompleted(state),
    achievements: listAchievements(state),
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
    submitTask,
    submitEducationScenario,
    buyToy,
    topUpEnergy,
    claimFreePetEnergy,
    completePlacePurchase,
    completeHomePayment,
    completeHomePaymentMode,
    applyPayment,
    completeVerifiedVisit,
    wearOutfit,
    clearOutfit,
    exchangeBonus,
    grantFamilyReward,
    /** Latest domain events from the last commit (debug / tests). */
    getLastEvents: () => lastEventsRef.current,
  }
}

export type GameController = ReturnType<typeof useGameState>
