import { useCallback, useEffect, useRef, useState } from 'react'
import { useBackgroundMusic } from './audio/useBackgroundMusic'
import { BottomNav, type TabId } from './components/BottomNav'
import { ShopDialog, type ShopTabId } from './components/ShopDialog'
import { TaskDialog } from './components/TaskDialog'
import { useGameState } from './game/useGameState'
import type { NotificationAction } from './notifications/feed'
import { FamilyProvider, useFamily } from './family/FamilyContext'
import { FamilyPage } from './family/FamilyPage'
import { NotificationsProvider, useNotifications } from './notifications/NotificationsContext'
import { NotificationToast, NotificationsCenter } from './notifications/NotificationUi'
import { Onboarding } from './onboarding/Onboarding'
import { AchievementsScreen } from './screens/AchievementsScreen'
import { HomeScreen } from './screens/HomeScreen'
import { MapScreen } from './screens/MapScreen'
import { PetScreen } from './screens/PetScreen'
import { ProfileScreen } from './screens/ProfileScreen'
import {
  applyReduceMotionClass,
  loadOnboardingDone,
  loadReduceMotion,
  saveOnboardingDone,
  saveReduceMotion,
} from './ui/prefs'
import './App.css'
import './styles/brand.css'
import './styles/frames.css'
import './styles/motion.css'

type DialogId = 'task' | 'shop' | null

function App() {
  const game = useGameState()
  const [notifAction, setNotifAction] = useState<{ action: NotificationAction } | null>(null)
  const onNotificationNavigate = useCallback((action: NotificationAction) => {
    setNotifAction({ action })
  }, [])
  return (
    <FamilyProvider game={game}>
      <NotificationsProvider state={game.state} onNavigate={onNotificationNavigate}>
        <AppBody game={game} notifAction={notifAction} />
      </NotificationsProvider>
    </FamilyProvider>
  )
}

function AppBody({
  game,
  notifAction,
}: {
  game: ReturnType<typeof useGameState>
  notifAction: { action: NotificationAction } | null
}) {
  const notifications = useNotifications()
  const centerOpen = notifications?.centerOpen ?? false
  const closeCenter = notifications?.closeCenter
  const family = useFamily()
  const familyOpen = (family?.pageOpen ?? false) && !centerOpen
  const closeFamily = family?.closePage
  const openFamily = family?.openPage
  const { musicEnabled, setMusicEnabled } = useBackgroundMusic()
  const [tab, setTab] = useState<TabId>('pet')
  const [dialog, setDialog] = useState<DialogId>(null)
  const [shopTab, setShopTab] = useState<ShopTabId>('goods')
  const [liveMessage, setLiveMessage] = useState('')
  const [onboardingDone, setOnboardingDone] = useState(loadOnboardingDone)
  const [showOnboarding, setShowOnboarding] = useState(() => !loadOnboardingDone())
  const [reduceMotion, setReduceMotionState] = useState(loadReduceMotion)

  const returnFocusRef = useRef<HTMLElement | null>(null)
  const bonusesPlusRef = useRef<HTMLButtonElement | null>(null)
  const shopRef = useRef<HTMLButtonElement | null>(null)
  const avatarRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    applyReduceMotionClass(reduceMotion)
  }, [reduceMotion])

  const onStatusChange = useCallback((message: string) => {
    setLiveMessage(message)
  }, [])

  const openDialog = useCallback(
    (
      id: Exclude<DialogId, null>,
      opener?: HTMLElement | null,
      nextShopTab: ShopTabId = 'goods',
    ) => {
      returnFocusRef.current =
        opener ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null)
      if (id === 'shop') setShopTab(nextShopTab)
      setDialog(id)
    },
    [],
  )

  const openWardrobe = useCallback(
    (opener?: HTMLElement | null) => {
      openDialog('shop', opener, 'wardrobe')
    },
    [openDialog],
  )

  const closeDialog = useCallback(() => {
    setDialog(null)
  }, [])

  const goTab = useCallback(
    (next: TabId) => {
      closeCenter?.()
      closeFamily?.()
      setTab(next)
    },
    [closeCenter, closeFamily],
  )

  // A tap on a notification leads to the right place.
  useEffect(() => {
    if (!notifAction) return
    const { action } = notifAction
    if (action === 'family') {
      openFamily?.()
    } else if (action === 'task') {
      setTab('pet')
      openDialog('task')
    } else if (action === 'achievements') {
      setTab('achievements')
    } else {
      setTab(action)
    }
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }, [notifAction, openDialog, openFamily])

  const completeOnboarding = useCallback(() => {
    saveOnboardingDone(true)
    setOnboardingDone(true)
    setShowOnboarding(false)
    setTab('pet')
  }, [])

  const skipOnboarding = useCallback(() => {
    saveOnboardingDone(true)
    setOnboardingDone(true)
    setShowOnboarding(false)
  }, [])

  const reopenOnboarding = useCallback(() => {
    setShowOnboarding(true)
  }, [])

  const setReduceMotion = useCallback((enabled: boolean) => {
    setReduceMotionState(enabled)
    saveReduceMotion(enabled)
    applyReduceMotionClass(enabled)
  }, [])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        К основному содержимому
      </a>

      {showOnboarding ? (
        <Onboarding onComplete={completeOnboarding} onSkip={skipOnboarding} />
      ) : null}

      {!showOnboarding ? <NotificationToast /> : null}

      <main className="app-main" id="main-content">
        {centerOpen ? <NotificationsCenter /> : null}
        {familyOpen ? <FamilyPage /> : null}
        {!centerOpen && !familyOpen && tab === 'home' && (
          <HomeScreen
            game={game}
            onOpenProfile={() => goTab('profile')}
          />
        )}
        {!centerOpen && !familyOpen && tab === 'map' && (
          <MapScreen
            game={game}
            onOpenWardrobe={openWardrobe}
            onOpenRewards={() => goTab('achievements')}
          />
        )}
        {!centerOpen && !familyOpen && tab === 'pet' && (
          <PetScreen
            game={game}
            onOpenProfile={() => goTab('profile')}
            onOpenTask={(opener) => openDialog('task', opener)}
            onOpenShop={(opener) => openDialog('shop', opener)}
            onStatusChange={onStatusChange}
            bonusesPlusRef={bonusesPlusRef}
            shopRef={shopRef}
            avatarRef={avatarRef}
          />
        )}
        {!centerOpen && !familyOpen && tab === 'achievements' && (
          <AchievementsScreen
            game={game}
            onOpenProfile={() => goTab('profile')}
            onOpenMap={() => goTab('map')}
            onOpenPet={() => goTab('pet')}
            onOpenWardrobe={openWardrobe}
            onOpenTask={() => openDialog('task')}
          />
        )}
        {!centerOpen && !familyOpen && tab === 'profile' && (
          <ProfileScreen
            game={game}
            musicEnabled={musicEnabled}
            onMusicEnabledChange={setMusicEnabled}
            reduceMotion={reduceMotion}
            onReduceMotionChange={setReduceMotion}
            onReplayOnboarding={reopenOnboarding}
            onboardingCompleted={onboardingDone}
            onOpenPet={() => goTab('pet')}
            onOpenAchievements={() => goTab('achievements')}
          />
        )}
      </main>

      {!showOnboarding ? (
        <BottomNav active={tab} onChange={goTab} />
      ) : null}

      <TaskDialog
        open={dialog === 'task'}
        state={game.state}
        onClose={closeDialog}
        onSubmit={game.submitTask}
        onSubmitScenario={game.submitEducationScenario}
        returnFocusRef={returnFocusRef}
      />
      <ShopDialog
        open={dialog === 'shop'}
        state={game.state}
        initialTab={shopTab}
        onClose={closeDialog}
        onPurchase={game.buyToy}
        onWear={game.wearOutfit}
        onClearOutfit={() => game.clearOutfit()}
        returnFocusRef={returnFocusRef}
      />
      <div className="sr-live" aria-live="polite">
        {liveMessage}
      </div>
    </div>
  )
}

export default App
