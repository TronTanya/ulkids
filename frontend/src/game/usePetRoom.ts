import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { IDLE_ACTIVITY, type PetActivity } from './petActivity'
import {
  BOWL_POINT,
  YARN_POINT,
  distance,
  nearestWalkable,
  randomFloorPoint,
  type RoomPoint,
} from './roomLayout'

const WASH_COMPLETE = 1
const STROKE_TO_JOY_PX = 18
const STROKE_RELEASE_MS = 160
const STROKE_KEYBOARD_MS = 280
const SLEEP_POSE_MS = 320
const WASH_HAPPY_MS = 900
const MAX_FOAM_SPOTS = 10
const PLAY_REACH_MS = 420
const PLAY_ROLL_MS = 700
const FEED_POSE_MS = 380
const CLEAN_SCRAP_COUNT = 3
const CLEAN_HAPPY_MS = 900
const BASKET_HIT_R = 0.09
const SCRAP_HOME: RoomPoint[] = [
  { x: 0.34, y: 0.78 },
  { x: 0.48, y: 0.86 },
  { x: 0.58, y: 0.74 },
]
const BASKET_POINT: RoomPoint = { x: 0.78, y: 0.72 }
/** Centered mascot anchor (Talking Tom style). */
const CENTER_POINT: RoomPoint = { x: 0.5, y: 0.62 }

export type StrokeFrame = 1 | 2 | 3
export type SleepFrame = 1 | 2 | 3
export type PlayFrame = 1 | 2 | 3
export type FeedFrame = 1 | 2 | 3
export type CleanPose = 'watch' | 'happy'
export type WashPose = 'scrub' | 'happy'
export type ScrapItem = {
  id: number
  home: RoomPoint
  pos: RoomPoint
  collected: boolean
}
export type FoamSpot = { id: number; x: number; y: number }
export type StagePoint = { x: number; y: number }

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

type UsePetRoomOptions = {
  sleeping: boolean
  stageRef: RefObject<HTMLElement | null>
  onTapReaction: () => void
  onPetSpeech: (text: string) => void
  onWashComplete: () => { ok: boolean; message: string }
  onPlayComplete: () => { ok: boolean; message: string }
  onFeedComplete: () => { ok: boolean; message: string }
  onCleanComplete: () => { ok: boolean; message: string }
  onSleepArrive: () => { ok: boolean; message: string }
}

export function usePetRoom({
  sleeping,
  stageRef,
  onTapReaction,
  onPetSpeech,
  onWashComplete,
  onPlayComplete,
  onFeedComplete,
  onCleanComplete,
  onSleepArrive,
}: UsePetRoomOptions) {
  const [position, setPosition] = useState<RoomPoint>(CENTER_POINT)
  const [facing, setFacing] = useState<1 | -1>(1)
  const [activity, setActivity] = useState<PetActivity>(() =>
    sleeping ? { kind: 'sleeping' } : IDLE_ACTIVITY,
  )
  const [hearts, setHearts] = useState(false)
  const [strokeFrame, setStrokeFrame] = useState<StrokeFrame>(1)
  const [sleepFrame, setSleepFrame] = useState<SleepFrame>(1)
  const [washPose, setWashPose] = useState<WashPose>('scrub')
  const [spongePos, setSpongePos] = useState<StagePoint | null>(null)
  const [foamSpots, setFoamSpots] = useState<FoamSpot[]>([])
  const [playFrame, setPlayFrame] = useState<PlayFrame>(1)
  const [feedFrame, setFeedFrame] = useState<FeedFrame>(1)
  const [yarnPos, setYarnPos] = useState<RoomPoint | null>(null)
  const [yarnDragging, setYarnDragging] = useState(false)
  const [bowlPos, setBowlPos] = useState<RoomPoint | null>(null)
  const [bowlDragging, setBowlDragging] = useState(false)
  const [scraps, setScraps] = useState<ScrapItem[]>([])
  const [selectedScrapId, setSelectedScrapId] = useState<number | null>(null)
  const [cleanPose, setCleanPose] = useState<CleanPose>('watch')
  const [sceneHidden, setSceneHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  )

  const positionRef = useRef(position)
  const activityRef = useRef(activity)
  const rafRef = useRef<number | null>(null)
  const autoTimerRef = useRef<number | null>(null)
  const washZonesRef = useRef(new Set<string>())
  const pettingRef = useRef(false)
  const washPointerId = useRef<number | null>(null)
  const strokeMovePxRef = useRef(0)
  const strokeLastPointRef = useRef<{ x: number; y: number } | null>(null)
  const strokeReleaseTimerRef = useRef<number | null>(null)
  const strokeKeyboardTimerRef = useRef<number | null>(null)
  const sleepPoseTimerRef = useRef<number | null>(null)
  const washHappyTimerRef = useRef<number | null>(null)
  const settlingSleepRef = useRef(false)
  const foamIdRef = useRef(0)
  const washDoneRef = useRef(false)
  const playDoneRef = useRef(false)
  const feedDoneRef = useRef(false)
  const cleanDoneRef = useRef(false)
  const yarnPosRef = useRef<RoomPoint | null>(null)
  const bowlPosRef = useRef<RoomPoint | null>(null)
  const scrapsRef = useRef<ScrapItem[]>([])
  const yarnPointerId = useRef<number | null>(null)
  const bowlPointerId = useRef<number | null>(null)
  const scrapPointerId = useRef<number | null>(null)
  const scrapDragId = useRef<number | null>(null)
  const yarnDragOrigin = useRef<RoomPoint | null>(null)
  const playTimerRef = useRef<number | null>(null)
  const feedTimerRef = useRef<number | null>(null)
  const cleanHappyTimerRef = useRef<number | null>(null)
  const yarnRollRafRef = useRef<number | null>(null)

  const clearStrokeTimers = useCallback(() => {
    if (strokeReleaseTimerRef.current !== null) {
      window.clearTimeout(strokeReleaseTimerRef.current)
      strokeReleaseTimerRef.current = null
    }
    if (strokeKeyboardTimerRef.current !== null) {
      window.clearTimeout(strokeKeyboardTimerRef.current)
      strokeKeyboardTimerRef.current = null
    }
  }, [])

  const clearSleepPoseTimer = useCallback(() => {
    if (sleepPoseTimerRef.current !== null) {
      window.clearTimeout(sleepPoseTimerRef.current)
      sleepPoseTimerRef.current = null
    }
  }, [])

  const clearWashHappyTimer = useCallback(() => {
    if (washHappyTimerRef.current !== null) {
      window.clearTimeout(washHappyTimerRef.current)
      washHappyTimerRef.current = null
    }
  }, [])

  const clearPlayTimer = useCallback(() => {
    if (playTimerRef.current !== null) {
      window.clearTimeout(playTimerRef.current)
      playTimerRef.current = null
    }
  }, [])

  const clearFeedTimer = useCallback(() => {
    if (feedTimerRef.current !== null) {
      window.clearTimeout(feedTimerRef.current)
      feedTimerRef.current = null
    }
  }, [])

  const clearCleanHappyTimer = useCallback(() => {
    if (cleanHappyTimerRef.current !== null) {
      window.clearTimeout(cleanHappyTimerRef.current)
      cleanHappyTimerRef.current = null
    }
  }, [])

  const stopYarnRoll = useCallback(() => {
    if (yarnRollRafRef.current !== null) {
      cancelAnimationFrame(yarnRollRafRef.current)
      yarnRollRafRef.current = null
    }
  }, [])

  useEffect(() => {
    yarnPosRef.current = yarnPos
  }, [yarnPos])

  useEffect(() => {
    bowlPosRef.current = bowlPos
  }, [bowlPos])

  useEffect(() => {
    scrapsRef.current = scraps
  }, [scraps])

  const startSleepPoseSequence = useCallback(() => {
    clearSleepPoseTimer()
    settlingSleepRef.current = true
    setFacing(1)
    if (prefersReducedMotion()) {
      setSleepFrame(3)
      return
    }
    setSleepFrame(1)
    sleepPoseTimerRef.current = window.setTimeout(() => {
      setSleepFrame(2)
      sleepPoseTimerRef.current = window.setTimeout(() => {
        setSleepFrame(3)
        sleepPoseTimerRef.current = null
      }, SLEEP_POSE_MS)
    }, SLEEP_POSE_MS)
  }, [clearSleepPoseTimer])

  const arriveInBed = useCallback(() => {
    setPosition(CENTER_POINT)
    setActivity({ kind: 'sleeping' })
    startSleepPoseSequence()
    onSleepArrive()
  }, [onSleepArrive, startSleepPoseSequence])

  useEffect(() => {
    positionRef.current = position
  }, [position])

  useEffect(() => {
    activityRef.current = activity
  }, [activity])

  useEffect(() => {
    const onVis = () => setSceneHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  useEffect(() => {
    if (sleeping) {
      clearStrokeTimers()
      clearWashHappyTimer()
      clearPlayTimer()
      clearFeedTimer()
      clearCleanHappyTimer()
      stopYarnRoll()
      pettingRef.current = false
      playDoneRef.current = false
      feedDoneRef.current = false
      cleanDoneRef.current = false
      setActivity({ kind: 'sleeping' })
      setPosition(CENTER_POINT)
      setHearts(false)
      setStrokeFrame(1)
      setWashPose('scrub')
      setSpongePos(null)
      setFoamSpots([])
      setYarnPos(null)
      setYarnDragging(false)
      setPlayFrame(1)
      setBowlPos(null)
      setBowlDragging(false)
      setFeedFrame(1)
      setScraps([])
      setSelectedScrapId(null)
      setCleanPose('watch')
      // Reload / external sleep: hold the final pose. Fresh bedtime animates 1→2→3.
      if (!settlingSleepRef.current) {
        clearSleepPoseTimer()
        setSleepFrame(3)
      }
      return
    }
    settlingSleepRef.current = false
    clearSleepPoseTimer()
    setSleepFrame(1)
    setActivity((current) =>
      current.kind === 'sleeping' ? IDLE_ACTIVITY : current,
    )
  }, [
    clearCleanHappyTimer,
    clearFeedTimer,
    clearPlayTimer,
    clearSleepPoseTimer,
    clearStrokeTimers,
    clearWashHappyTimer,
    sleeping,
    stopYarnRoll,
  ])

  useEffect(
    () => () => {
      clearStrokeTimers()
      clearSleepPoseTimer()
      clearWashHappyTimer()
      clearPlayTimer()
      clearFeedTimer()
      clearCleanHappyTimer()
      stopYarnRoll()
    },
    [
      clearCleanHappyTimer,
      clearFeedTimer,
      clearPlayTimer,
      clearSleepPoseTimer,
      clearStrokeTimers,
      clearWashHappyTimer,
      stopYarnRoll,
    ],
  )

  const stopRaf = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }

  const clearAutoTimer = () => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current)
      autoTimerRef.current = null
    }
  }

  const finishPlaySession = useCallback(() => {
    if (playDoneRef.current) return
    playDoneRef.current = true
    const result = onPlayComplete()
    if (result.ok) {
      onPetSpeech(result.message)
      setHearts(true)
      setPlayFrame(3)
    } else {
      onPetSpeech(result.message)
    }
    clearPlayTimer()
    playTimerRef.current = window.setTimeout(() => {
      playTimerRef.current = null
      stopYarnRoll()
      setHearts(false)
      setYarnPos(null)
      setPlayFrame(1)
      playDoneRef.current = false
      setActivity(IDLE_ACTIVITY)
      activityRef.current = IDLE_ACTIVITY
    }, prefersReducedMotion() ? 220 : PLAY_ROLL_MS)
  }, [clearPlayTimer, onPetSpeech, onPlayComplete, stopYarnRoll])

  const rollYarnFromPet = useCallback(() => {
    const yarn = yarnPosRef.current
    const pet = positionRef.current
    if (!yarn) {
      finishPlaySession()
      return
    }
    let dx = yarn.x - pet.x
    let dy = yarn.y - pet.y
    const len = Math.hypot(dx, dy) || 1
    dx /= len
    dy /= len
    const face = yarn.x >= pet.x ? 1 : -1
    dx += face * 0.15
    const n = Math.hypot(dx, dy) || 1
    dx /= n
    dy /= n

    stopYarnRoll()
    const start = performance.now()
    const from = { ...yarn }
    const travel = prefersReducedMotion() ? 0.08 : 0.22
    const dest = nearestWalkable({
      x: from.x + dx * travel,
      y: from.y + dy * travel,
    })

    const step = (now: number) => {
      const t = Math.min(
        1,
        (now - start) / (prefersReducedMotion() ? 180 : PLAY_ROLL_MS),
      )
      const eased = 1 - (1 - t) * (1 - t)
      const next = {
        x: from.x + (dest.x - from.x) * eased,
        y: from.y + (dest.y - from.y) * eased,
      }
      setYarnPos(next)
      yarnPosRef.current = next
      if (t < 1) {
        yarnRollRafRef.current = requestAnimationFrame(step)
      } else {
        yarnRollRafRef.current = null
      }
    }
    yarnRollRafRef.current = requestAnimationFrame(step)
  }, [finishPlaySession, stopYarnRoll])

  const beginPlayReach = useCallback(() => {
    setActivity({ kind: 'playing', phase: 'reach' })
    activityRef.current = { kind: 'playing', phase: 'reach' }
    const yarn = yarnPosRef.current
    if (yarn) {
      setFacing(yarn.x >= positionRef.current.x ? 1 : -1)
    }
    setPlayFrame(2)
    onPetSpeech('Лови клубок! 🧶')
    clearPlayTimer()
    playTimerRef.current = window.setTimeout(() => {
      setActivity({ kind: 'playing', phase: 'roll' })
      activityRef.current = { kind: 'playing', phase: 'roll' }
      rollYarnFromPet()
      finishPlaySession()
    }, prefersReducedMotion() ? 120 : PLAY_REACH_MS)
  }, [clearPlayTimer, finishPlaySession, onPetSpeech, rollYarnFromPet])

  const placeBowlUnderMuzzle = useCallback((face: 1 | -1) => {
    const pet = positionRef.current
    const next = nearestWalkable({
      x: pet.x + face * 0.05,
      y: pet.y + 0.04,
    })
    setBowlPos(next)
    bowlPosRef.current = next
  }, [])

  const beginFeedEat = useCallback(() => {
    const bowl = bowlPosRef.current
    const face: 1 | -1 =
      bowl && bowl.x >= positionRef.current.x ? 1 : -1
    setFacing(face)
    setActivity({ kind: 'feeding', phase: 'eat' })
    activityRef.current = { kind: 'feeding', phase: 'eat' }
    setFeedFrame(1)
    onPetSpeech('Ням-ням… 🍽️')
    clearFeedTimer()
    const stepMs = prefersReducedMotion() ? 120 : FEED_POSE_MS
    feedTimerRef.current = window.setTimeout(() => {
      setFeedFrame(2)
      placeBowlUnderMuzzle(face)
      feedTimerRef.current = window.setTimeout(() => {
        setFeedFrame(3)
        if (feedDoneRef.current) return
        feedDoneRef.current = true
        const result = onFeedComplete()
        if (result.ok) {
          onPetSpeech(result.message)
          setHearts(true)
        } else {
          onPetSpeech(result.message)
        }
        feedTimerRef.current = window.setTimeout(() => {
          feedTimerRef.current = null
          setHearts(false)
          setBowlPos(null)
          setFeedFrame(1)
          feedDoneRef.current = false
          setActivity(IDLE_ACTIVITY)
          activityRef.current = IDLE_ACTIVITY
        }, stepMs)
      }, stepMs)
    }, stepMs)
  }, [clearFeedTimer, onFeedComplete, onPetSpeech, placeBowlUnderMuzzle])

  // Mascot stays centered — no room walking.
  useEffect(() => {
    clearAutoTimer()
    setPosition(CENTER_POINT)
  }, [sleeping, sceneHidden])

  useEffect(() => () => stopRaf(), [])

  const pointFromClient = useCallback(
    (clientX: number, clientY: number): RoomPoint | null => {
      const stage = stageRef.current
      if (!stage) return null
      const rect = stage.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      return nearestWalkable({
        x: (clientX - rect.left) / rect.width,
        y: (clientY - rect.top) / rect.height,
      })
    },
    [stageRef],
  )

  const onFloorPointerDown = useCallback(
    (_event: ReactPointerEvent<HTMLElement>) => {
      // Floor taps no longer move the pet.
    },
    [],
  )

  const beginPetting = useCallback(() => {
    if (sleeping) return
    const kind = activityRef.current.kind
    if (
      kind === 'washing' ||
      kind === 'playing' ||
      kind === 'feeding' ||
      kind === 'cleaning' ||
      kind === 'heading_to_bed' ||
      kind === 'sleeping'
    ) {
      return
    }
    clearStrokeTimers()
    stopRaf()
    clearAutoTimer()
    pettingRef.current = true
    strokeMovePxRef.current = 0
    strokeLastPointRef.current = null
    setActivity({ kind: 'petting' })
    setStrokeFrame(prefersReducedMotion() ? 3 : 2)
    setHearts(true)
    onPetSpeech('Мррр… приятно 💚')
  }, [clearStrokeTimers, onPetSpeech, sleeping])

  const endPetting = useCallback(() => {
    if (!pettingRef.current && activityRef.current.kind !== 'petting') return
    pettingRef.current = false
    strokeLastPointRef.current = null
    setHearts(false)
    if (sleeping) {
      setStrokeFrame(1)
      return
    }
    clearStrokeTimers()
    if (prefersReducedMotion()) {
      setStrokeFrame(1)
      setActivity(IDLE_ACTIVITY)
      return
    }
    setStrokeFrame(2)
    strokeReleaseTimerRef.current = window.setTimeout(() => {
      strokeReleaseTimerRef.current = null
      setStrokeFrame(1)
      setActivity(IDLE_ACTIVITY)
    }, STROKE_RELEASE_MS)
  }, [clearStrokeTimers, sleeping])

  const onPetPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      event.stopPropagation()
      if (sleeping) {
        onTapReaction()
        return
      }
      if (activityRef.current.kind === 'washing') return
      if (event.pointerType === 'mouse' && event.button !== 0) return

      // Short tap vs stroke: start petting on pointer down; click still ok.
      beginPetting()
      strokeLastPointRef.current = { x: event.clientX, y: event.clientY }
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    },
    [beginPetting, onTapReaction, sleeping],
  )

  const onPetPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind !== 'petting') return
      if (!pettingRef.current) return
      setHearts(true)
      const last = strokeLastPointRef.current
      if (last) {
        const dx = event.clientX - last.x
        const dy = event.clientY - last.y
        strokeMovePxRef.current += Math.hypot(dx, dy)
      }
      strokeLastPointRef.current = { x: event.clientX, y: event.clientY }
      if (
        !prefersReducedMotion() &&
        strokeMovePxRef.current >= STROKE_TO_JOY_PX
      ) {
        setStrokeFrame(3)
      }
      event.preventDefault()
    },
    [],
  )

  const onPetPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind === 'petting') {
        endPetting()
        try {
          event.currentTarget.releasePointerCapture(event.pointerId)
        } catch {
          /* ignore */
        }
        return
      }
      // Tap without drag → short reaction when not washing.
      if (
        !sleeping &&
        activityRef.current.kind !== 'washing' &&
        activityRef.current.kind !== 'heading_to_bed'
      ) {
        onTapReaction()
      }
    },
    [endPetting, onTapReaction, sleeping],
  )

  const onPetPointerCancel = useCallback(() => {
    endPetting()
  }, [endPetting])

  const updateSpongeFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current
      if (!stage) return
      const rect = stage.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      setSpongePos({
        x: ((clientX - rect.left) / rect.width) * 100,
        y: ((clientY - rect.top) / rect.height) * 100,
      })
    },
    [stageRef],
  )

  const addFoamAtClient = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current
      if (!stage) return
      const pet = stage.querySelector('.pet-sprite') as HTMLElement | null
      if (!pet) return
      const rect = pet.getBoundingClientRect()
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return
      }
      const x = ((clientX - rect.left) / rect.width) * 100
      const y = ((clientY - rect.top) / rect.height) * 100
      setFoamSpots((prev) => {
        if (
          prev.some(
            (spot) => Math.hypot(spot.x - x, spot.y - y) < 10,
          )
        ) {
          return prev
        }
        foamIdRef.current += 1
        return [
          ...prev,
          { id: foamIdRef.current, x, y },
        ].slice(-MAX_FOAM_SPOTS)
      })
    },
    [stageRef],
  )

  const startWashing = useCallback(() => {
    stopRaf()
    clearAutoTimer()
    clearWashHappyTimer()
    washZonesRef.current = new Set()
    washPointerId.current = null
    washDoneRef.current = false
    setWashPose('scrub')
    setSpongePos({ x: 72, y: 36 })
    setFoamSpots([])
    setActivity({ kind: 'washing', progress: 0 })
    onPetSpeech('Проведи губкой по котёнку')
    return true
  }, [clearWashHappyTimer, onPetSpeech])

  const cancelWashing = useCallback(() => {
    if (activityRef.current.kind !== 'washing') return
    if (washDoneRef.current) return
    clearWashHappyTimer()
    washZonesRef.current = new Set()
    washPointerId.current = null
    washDoneRef.current = false
    setWashPose('scrub')
    setSpongePos(null)
    setFoamSpots([])
    setActivity(IDLE_ACTIVITY)
    onPetSpeech('Ладно, помоем позже')
  }, [clearWashHappyTimer, onPetSpeech])

  const finishWashing = useCallback(() => {
    if (activityRef.current.kind !== 'washing') return
    if (washDoneRef.current) return
    // Synchronous guard so gesture completion cannot charge twice.
    washDoneRef.current = true
    washPointerId.current = null
    setSpongePos(null)
    setFoamSpots([])
    const result = onWashComplete()
    if (result.ok) {
      setWashPose('happy')
      setActivity({ kind: 'washing', progress: 1 })
      activityRef.current = { kind: 'washing', progress: 1 }
      onPetSpeech('Чистый и довольный! ✨')
      setHearts(true)
      clearWashHappyTimer()
      washHappyTimerRef.current = window.setTimeout(() => {
        washHappyTimerRef.current = null
        washDoneRef.current = false
        setWashPose('scrub')
        setHearts(false)
        setActivity(IDLE_ACTIVITY)
        activityRef.current = IDLE_ACTIVITY
      }, prefersReducedMotion() ? 200 : WASH_HAPPY_MS)
    } else {
      washDoneRef.current = false
      setWashPose('scrub')
      setActivity(IDLE_ACTIVITY)
      activityRef.current = IDLE_ACTIVITY
      onPetSpeech(result.message)
    }
  }, [clearWashHappyTimer, onPetSpeech, onWashComplete])

  const zoneFromPoint = (clientX: number, clientY: number): string | null => {
    const stage = stageRef.current
    if (!stage) return null
    const pet = stage.querySelector('.pet-sprite') as HTMLElement | null
    if (!pet) return null
    const rect = pet.getBoundingClientRect()
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return null
    }
    const nx = (clientX - rect.left) / rect.width
    const ny = (clientY - rect.top) / rect.height
    const col = nx < 0.33 ? 'L' : nx < 0.66 ? 'C' : 'R'
    const row = ny < 0.33 ? 'T' : ny < 0.66 ? 'M' : 'B'
    return `${col}${row}`
  }

  const applyWashContact = useCallback(
    (clientX: number, clientY: number) => {
      if (washDoneRef.current) return
      updateSpongeFromClient(clientX, clientY)
      const zone = zoneFromPoint(clientX, clientY)
      if (!zone) return
      addFoamAtClient(clientX, clientY)
      washZonesRef.current.add(zone)
      const progress = Math.min(
        WASH_COMPLETE,
        washZonesRef.current.size / 6,
      )
      setActivity({ kind: 'washing', progress })
      if (progress >= WASH_COMPLETE) finishWashing()
    },
    [addFoamAtClient, finishWashing, updateSpongeFromClient],
  )

  const onWashPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind !== 'washing') return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      washPointerId.current = event.pointerId
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
      applyWashContact(event.clientX, event.clientY)
    },
    [applyWashContact],
  )

  const onWashPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind !== 'washing') return
      if (
        washPointerId.current !== null &&
        event.pointerId !== washPointerId.current
      ) {
        return
      }
      if (washPointerId.current === null) {
        updateSpongeFromClient(event.clientX, event.clientY)
        return
      }
      applyWashContact(event.clientX, event.clientY)
      event.preventDefault()
    },
    [applyWashContact, updateSpongeFromClient],
  )

  const onWashPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (washPointerId.current === event.pointerId) {
        washPointerId.current = null
        try {
          event.currentTarget.releasePointerCapture(event.pointerId)
        } catch {
          /* ignore */
        }
      }
    },
    [],
  )

  const goToBed = useCallback(() => {
    if (sleeping) return false
    onPetSpeech('Спокойной ночи… 🛏️')
    arriveInBed()
    return true
  }, [arriveInBed, onPetSpeech, sleeping])

  const chaseReleasedYarn = useCallback(() => {
    const yarn = yarnPosRef.current
    if (!yarn || playDoneRef.current) return
    setYarnDragging(false)
    onPetSpeech('Ура, клубок! 🧶')
    beginPlayReach()
  }, [beginPlayReach, onPetSpeech])

  const startPlaying = useCallback(() => {
    stopRaf()
    clearAutoTimer()
    clearPlayTimer()
    stopYarnRoll()
    playDoneRef.current = false
    yarnPointerId.current = null
    const start = { ...YARN_POINT }
    setYarnPos(start)
    yarnPosRef.current = start
    setYarnDragging(false)
    setPlayFrame(1)
    setActivity({ kind: 'playing', phase: 'aim' })
    activityRef.current = { kind: 'playing', phase: 'aim' }
    onPetSpeech('Перетащи клубок по полу')
    return true
  }, [clearPlayTimer, onPetSpeech, stopYarnRoll])

  const cancelPlaying = useCallback(() => {
    if (activityRef.current.kind !== 'playing') return
    if (playDoneRef.current) return
    stopRaf()
    clearPlayTimer()
    stopYarnRoll()
    yarnPointerId.current = null
    setYarnDragging(false)
    setYarnPos(null)
    setPlayFrame(1)
    setActivity(IDLE_ACTIVITY)
    activityRef.current = IDLE_ACTIVITY
    onPetSpeech('Поиграем в другой раз')
  }, [clearPlayTimer, onPetSpeech, stopYarnRoll])

  const tossYarnAccessible = useCallback(() => {
    if (activityRef.current.kind !== 'playing') return
    if (activityRef.current.phase !== 'aim') return
    const dest = randomFloorPoint()
    setYarnPos(dest)
    yarnPosRef.current = dest
    chaseReleasedYarn()
  }, [chaseReleasedYarn])

  const onYarnPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind !== 'playing') return
      if (activityRef.current.phase !== 'aim') return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.stopPropagation()
      yarnPointerId.current = event.pointerId
      setYarnDragging(true)
      const point = pointFromClient(event.clientX, event.clientY)
      if (point) {
        yarnDragOrigin.current = point
        setYarnPos(point)
        yarnPosRef.current = point
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    },
    [pointFromClient],
  )

  const onYarnPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (yarnPointerId.current !== event.pointerId) return
      const point = pointFromClient(event.clientX, event.clientY)
      if (!point) return
      setYarnPos(point)
      yarnPosRef.current = point
      event.preventDefault()
    },
    [pointFromClient],
  )

  const onYarnPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (yarnPointerId.current !== event.pointerId) return
      yarnPointerId.current = null
      setYarnDragging(false)
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
      chaseReleasedYarn()
    },
    [chaseReleasedYarn],
  )

  const onYarnPointerCancel = useCallback(() => {
    yarnPointerId.current = null
    setYarnDragging(false)
  }, [])

  const chaseReleasedBowl = useCallback(() => {
    const bowl = bowlPosRef.current
    if (!bowl || feedDoneRef.current) return
    setBowlDragging(false)
    onPetSpeech('Ням-ням… 🍽️')
    beginFeedEat()
  }, [beginFeedEat, onPetSpeech])

  const startFeeding = useCallback(() => {
    stopRaf()
    clearAutoTimer()
    clearFeedTimer()
    feedDoneRef.current = false
    bowlPointerId.current = null
    const start = { ...BOWL_POINT }
    setBowlPos(start)
    bowlPosRef.current = start
    setBowlDragging(false)
    setFeedFrame(1)
    setActivity({ kind: 'feeding', phase: 'aim' })
    activityRef.current = { kind: 'feeding', phase: 'aim' }
    onPetSpeech('Поставь миску на пол')
    return true
  }, [clearFeedTimer, onPetSpeech])

  const cancelFeeding = useCallback(() => {
    if (activityRef.current.kind !== 'feeding') return
    if (feedDoneRef.current) return
    stopRaf()
    clearFeedTimer()
    bowlPointerId.current = null
    setBowlDragging(false)
    setBowlPos(null)
    setFeedFrame(1)
    setActivity(IDLE_ACTIVITY)
    activityRef.current = IDLE_ACTIVITY
    onPetSpeech('Покормим позже')
  }, [clearFeedTimer, onPetSpeech])

  const placeBowlAccessible = useCallback(() => {
    if (activityRef.current.kind !== 'feeding') return
    if (activityRef.current.phase !== 'aim') return
    const dest = randomFloorPoint()
    setBowlPos(dest)
    bowlPosRef.current = dest
    chaseReleasedBowl()
  }, [chaseReleasedBowl])

  const onBowlPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (activityRef.current.kind !== 'feeding') return
      if (activityRef.current.phase !== 'aim') return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.stopPropagation()
      bowlPointerId.current = event.pointerId
      setBowlDragging(true)
      const point = pointFromClient(event.clientX, event.clientY)
      if (point) {
        setBowlPos(point)
        bowlPosRef.current = point
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    },
    [pointFromClient],
  )

  const onBowlPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (bowlPointerId.current !== event.pointerId) return
      const point = pointFromClient(event.clientX, event.clientY)
      if (!point) return
      setBowlPos(point)
      bowlPosRef.current = point
      event.preventDefault()
    },
    [pointFromClient],
  )

  const onBowlPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (bowlPointerId.current !== event.pointerId) return
      bowlPointerId.current = null
      setBowlDragging(false)
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
      chaseReleasedBowl()
    },
    [chaseReleasedBowl],
  )

  const onBowlPointerCancel = useCallback(() => {
    bowlPointerId.current = null
    setBowlDragging(false)
  }, [])

  const finishCleaning = useCallback(() => {
    if (cleanDoneRef.current) return
    cleanDoneRef.current = true
    setCleanPose('happy')
    setActivity({ kind: 'cleaning', phase: 'done', collected: CLEAN_SCRAP_COUNT })
    activityRef.current = {
      kind: 'cleaning',
      phase: 'done',
      collected: CLEAN_SCRAP_COUNT,
    }
    const result = onCleanComplete()
    if (result.ok) {
      onPetSpeech(result.message)
      setHearts(true)
    } else {
      onPetSpeech(result.message)
    }
    clearCleanHappyTimer()
    cleanHappyTimerRef.current = window.setTimeout(() => {
      cleanHappyTimerRef.current = null
      setHearts(false)
      setScraps([])
      setSelectedScrapId(null)
      setCleanPose('watch')
      cleanDoneRef.current = false
      setActivity(IDLE_ACTIVITY)
      activityRef.current = IDLE_ACTIVITY
    }, prefersReducedMotion() ? 220 : CLEAN_HAPPY_MS)
  }, [clearCleanHappyTimer, onCleanComplete, onPetSpeech])

  const collectScrap = useCallback(
    (id: number) => {
      if (activityRef.current.kind !== 'cleaning') return
      if (activityRef.current.phase !== 'tidy') return
      if (cleanDoneRef.current) return
      const current = scrapsRef.current
      const target = current.find((s) => s.id === id)
      if (!target || target.collected) return
      const next = current.map((s) =>
        s.id === id
          ? { ...s, collected: true, pos: { ...BASKET_POINT } }
          : s,
      )
      scrapsRef.current = next
      setScraps(next)
      setSelectedScrapId(null)
      const collected = next.filter((s) => s.collected).length
      setActivity({ kind: 'cleaning', phase: 'tidy', collected })
      activityRef.current = { kind: 'cleaning', phase: 'tidy', collected }
      onPetSpeech(
        collected >= CLEAN_SCRAP_COUNT
          ? 'Ура, чисто! ✨'
          : `В корзине ${collected} из ${CLEAN_SCRAP_COUNT}`,
      )
      if (collected >= CLEAN_SCRAP_COUNT) {
        finishCleaning()
      }
    },
    [finishCleaning, onPetSpeech],
  )

  const startCleaning = useCallback(() => {
    stopRaf()
    clearAutoTimer()
    clearCleanHappyTimer()
    cleanDoneRef.current = false
    scrapPointerId.current = null
    scrapDragId.current = null
    const items: ScrapItem[] = SCRAP_HOME.slice(0, CLEAN_SCRAP_COUNT).map(
      (home, index) => ({
        id: index + 1,
        home: { ...home },
        pos: { ...home },
        collected: false,
      }),
    )
    scrapsRef.current = items
    setScraps(items)
    setSelectedScrapId(null)
    setCleanPose('watch')
    setActivity({ kind: 'cleaning', phase: 'tidy', collected: 0 })
    activityRef.current = { kind: 'cleaning', phase: 'tidy', collected: 0 }
    onPetSpeech('Сложи бумажки в корзину')
    return true
  }, [clearCleanHappyTimer, onPetSpeech])

  const cancelCleaning = useCallback(() => {
    if (activityRef.current.kind !== 'cleaning') return
    if (cleanDoneRef.current) return
    stopRaf()
    clearCleanHappyTimer()
    scrapPointerId.current = null
    scrapDragId.current = null
    setScraps([])
    setSelectedScrapId(null)
    setCleanPose('watch')
    setActivity(IDLE_ACTIVITY)
    activityRef.current = IDLE_ACTIVITY
    onPetSpeech('Уберём позже')
  }, [clearCleanHappyTimer, onPetSpeech])

  const onScrapPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>, id: number) => {
      if (activityRef.current.kind !== 'cleaning') return
      if (activityRef.current.phase !== 'tidy') return
      const scrap = scrapsRef.current.find((s) => s.id === id)
      if (!scrap || scrap.collected) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.stopPropagation()
      scrapPointerId.current = event.pointerId
      scrapDragId.current = id
      setSelectedScrapId(id)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    },
    [],
  )

  const onScrapPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (scrapPointerId.current !== event.pointerId) return
      const id = scrapDragId.current
      if (id === null) return
      const point = pointFromClient(event.clientX, event.clientY)
      if (!point) return
      setScraps((prev) => {
        const next = prev.map((s) =>
          s.id === id && !s.collected ? { ...s, pos: point } : s,
        )
        scrapsRef.current = next
        return next
      })
      event.preventDefault()
    },
    [pointFromClient],
  )

  const onScrapPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (scrapPointerId.current !== event.pointerId) return
      const id = scrapDragId.current
      scrapPointerId.current = null
      scrapDragId.current = null
      try {
        event.currentTarget.releasePointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
      if (id === null) return
      const scrap = scrapsRef.current.find((s) => s.id === id)
      if (!scrap || scrap.collected) return
      const point = pointFromClient(event.clientX, event.clientY) ?? scrap.pos
      if (distance(point, BASKET_POINT) <= BASKET_HIT_R) {
        collectScrap(id)
        return
      }
      // Dropped outside → return home; keep selection for tap-to-basket.
      setScraps((prev) => {
        const next = prev.map((s) =>
          s.id === id && !s.collected ? { ...s, pos: { ...s.home } } : s,
        )
        scrapsRef.current = next
        return next
      })
      setSelectedScrapId(id)
    },
    [collectScrap, pointFromClient],
  )

  const onScrapPointerCancel = useCallback(() => {
    const id = scrapDragId.current
    scrapPointerId.current = null
    scrapDragId.current = null
    if (id === null) return
    setScraps((prev) => {
      const next = prev.map((s) =>
        s.id === id && !s.collected ? { ...s, pos: { ...s.home } } : s,
      )
      scrapsRef.current = next
      return next
    })
  }, [])

  const onBasketActivate = useCallback(() => {
    if (activityRef.current.kind !== 'cleaning') return
    if (activityRef.current.phase !== 'tidy') return
    if (selectedScrapId === null) {
      onPetSpeech('Сначала выбери бумажку')
      return
    }
    collectScrap(selectedScrapId)
  }, [collectScrap, onPetSpeech, selectedScrapId])

  const petKeyboardStroke = useCallback(() => {
    beginPetting()
    clearStrokeTimers()
    if (prefersReducedMotion()) {
      strokeKeyboardTimerRef.current = window.setTimeout(() => {
        strokeKeyboardTimerRef.current = null
        endPetting()
      }, 200)
      return
    }
    strokeKeyboardTimerRef.current = window.setTimeout(() => {
      if (pettingRef.current) setStrokeFrame(3)
      strokeKeyboardTimerRef.current = window.setTimeout(() => {
        strokeKeyboardTimerRef.current = null
        endPetting()
      }, STROKE_KEYBOARD_MS)
    }, STROKE_KEYBOARD_MS)
  }, [beginPetting, clearStrokeTimers, endPetting])

  const scale = 1
  const washProgress =
    activity.kind === 'washing' ? activity.progress : 0

  const playing = activity.kind === 'playing'
  const playAiming = playing && activity.phase === 'aim'
  const feeding = activity.kind === 'feeding'
  const feedAiming = feeding && activity.phase === 'aim'
  const cleaning = activity.kind === 'cleaning'
  const cleanProgress =
    activity.kind === 'cleaning' ? activity.collected : 0

  return {
    position,
    facing,
    scale,
    activity,
    hearts,
    foamSpots,
    spongePos,
    strokeFrame,
    sleepFrame,
    playFrame,
    feedFrame,
    cleanPose,
    washPose,
    washProgress,
    yarnPos,
    yarnDragging,
    bowlPos,
    bowlDragging,
    scraps,
    selectedScrapId,
    basketPos: BASKET_POINT,
    playing,
    playAiming,
    feeding,
    feedAiming,
    cleaning,
    cleanProgress,
    onFloorPointerDown,
    onPetPointerDown,
    onPetPointerMove,
    onPetPointerUp,
    onPetPointerCancel,
    onWashPointerDown,
    onWashPointerMove,
    onWashPointerUp,
    onYarnPointerDown,
    onYarnPointerMove,
    onYarnPointerUp,
    onYarnPointerCancel,
    onBowlPointerDown,
    onBowlPointerMove,
    onBowlPointerUp,
    onBowlPointerCancel,
    onScrapPointerDown,
    onScrapPointerMove,
    onScrapPointerUp,
    onScrapPointerCancel,
    onBasketActivate,
    startWashing,
    cancelWashing,
    finishWashing,
    startPlaying,
    cancelPlaying,
    tossYarnAccessible,
    startFeeding,
    cancelFeeding,
    placeBowlAccessible,
    startCleaning,
    cancelCleaning,
    goToBed,
    petKeyboardStroke,
  }
}

export type PetRoomController = ReturnType<typeof usePetRoom>
