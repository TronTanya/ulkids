import { CloudSave } from '../api/CloudSave'
import { useCallback, useRef, useState } from 'react'
import logoMark from '../assets/brand/logo-mark.png'
import { Modal } from '../components/Modal'
import { MIG_HERO_SRC } from '../game/migMascot'
import { StatsDialog } from '../components/StatsDialog'
import type { GameController } from '../game/useGameState'
import {
  NAME_MAX,
  NAME_MIN,
  PLAYER_SUBTITLE,
  loadPlayerName,
  savePlayerName,
} from '../profile/profilePrefs'
import { xpLabel, xpProgress, xpToNextLevel } from '../game/xp'
import { PurchaseRows } from '../components/PurchaseRows'
import { listAllPurchases } from '../profile/purchases'
import { BRAND_ICONS } from '../ui/brandIcons'
import { rewardsProgressSummary } from '../rewards/progress'
import {
  PurchaseDetailSheet,
  PurchaseHistoryPage,
  SettingsPage,
} from './ProfilePages'
import { type PurchaseRecord } from '../profile/purchases'
import { useNotifications } from '../notifications/NotificationsContext'
import { NotificationBell } from '../notifications/NotificationUi'
import { FamilyEntryCard } from '../family/FamilyPage'
import './ProfileScreen.css'

type ProfileDialog = 'edit' | 'notifications' | 'settings' | 'purchases' | null

type ProfileScreenProps = {
  game: GameController
  musicEnabled: boolean
  onMusicEnabledChange: (enabled: boolean) => void
  reduceMotion: boolean
  onReduceMotionChange: (enabled: boolean) => void
  onReplayOnboarding: () => void
  onboardingCompleted: boolean
  onOpenPet: () => void
  onOpenAchievements: () => void
}

export function ProfileScreen({
  game,
  musicEnabled,
  onMusicEnabledChange,
  reduceMotion,
  onReduceMotionChange,
  onReplayOnboarding,
  onboardingCompleted,
  onOpenPet,
  onOpenAchievements,
}: ProfileScreenProps) {
  const { state } = game
  const purchases = listAllPurchases(state)
  const previewPurchases = purchases.slice(0, 3)

  const [playerName, setPlayerName] = useState(loadPlayerName)
  const notificationsCtx = useNotifications()
  const [dialog, setDialog] = useState<ProfileDialog>(null)
  const [page, setPage] = useState<'settings' | 'notifications' | 'purchases' | null>(null)
  const [detail, setDetail] = useState<PurchaseRecord | null>(null)
  const [showHelp, setShowHelp] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [draftName, setDraftName] = useState(playerName)
  const [nameError, setNameError] = useState('')

  const returnFocusRef = useRef<HTMLElement | null>(null)
  const settingsRef = useRef<HTMLButtonElement | null>(null)
  const editRef = useRef<HTMLButtonElement | null>(null)
  const allPurchasesRef = useRef<HTMLButtonElement | null>(null)
  const statsReturnRef = useRef<HTMLElement | null>(null)
  const xpMax = xpToNextLevel(state.level)
  const xpNow = state.xp ?? 0
  const xpPercent = Math.round(xpProgress(state) * 100)
  const rewardsSummary = rewardsProgressSummary(state)
  const achievementsDone = rewardsSummary.unlocked
  const achievementsTotal = rewardsSummary.total // shown as «N из M»

  const backToProfile = () => {
    setPage(null)
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }

  const openDialog = useCallback(
    (id: Exclude<ProfileDialog, null>, opener?: HTMLElement | null) => {
      returnFocusRef.current =
        opener ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null)
      if (id === 'edit') {
        setDraftName(playerName)
        setNameError('')
      }
      if (id === 'notifications') {
        notificationsCtx?.openCenter()
        return
      }
      if (id !== 'edit') {
        setPage(id)
        document.querySelector('.app-main')?.scrollTo({ top: 0 })
        return
      }
      setDialog(id)
    },
    [playerName, notificationsCtx],
  )

  const closeDialog = useCallback(() => {
    setDialog(null)
  }, [])

  const saveName = useCallback(() => {
    const trimmed = draftName.trim()
    if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
      setNameError(`Имя: от ${NAME_MIN} до ${NAME_MAX} символов`)
      return
    }
    if (!savePlayerName(trimmed)) {
      setNameError('Не удалось сохранить имя')
      return
    }
    setPlayerName(trimmed)
    setNameError('')
    setDialog(null)
  }, [draftName])

  const modalTitle =
    dialog === 'edit'
      ? 'Имя игрока'
      : dialog === 'notifications'
        ? 'Уведомления'
        : dialog === 'settings'
          ? 'Настройки'
          : dialog === 'purchases'
            ? 'История покупок'
            : ''

  return (
    <div className={page ? 'profile-screen profile-screen--page' : 'profile-screen'}>
      {page === 'purchases' ? (
        <PurchaseHistoryPage
          items={purchases}
          onBack={backToProfile}
          onSelect={setDetail}
        />
      ) : page === 'settings' ? (
        <SettingsPage
          playerName={playerName}
          musicEnabled={musicEnabled}
          onMusicEnabledChange={onMusicEnabledChange}
          reduceMotion={reduceMotion}
          onReduceMotionChange={onReduceMotionChange}
          onboardingCompleted={onboardingCompleted}
          onReplayOnboarding={() => {
            setPage(null)
            onReplayOnboarding()
          }}
          onEditName={() => openDialog('edit')}
          onOpenNotifications={() => openDialog('notifications')}
          onOpenHelp={() => setShowHelp(true)}
          onBack={backToProfile}
          extra={
            <div className="fx-card fx-card--pad">
              <CloudSave />
            </div>
          }
        />
      ) : (
      <>
      <header className="profile-header">
        <div className="profile-header__brand" aria-label="Улыбка">
          <span className="profile-header__logo" aria-hidden="true">
            <img src={logoMark} alt="" width={36} height={31} draggable={false} />
          </span>
          <h1 className="profile-header__title">Улыбка</h1>
          <span className="app-header__kids" aria-hidden="true">
            Kids
          </span>
        </div>
        <div className="profile-header__actions">
          <NotificationBell className="profile-icon-btn notif-bell--profile" />
          <button
            ref={settingsRef}
            type="button"
            className="profile-icon-btn"
            aria-label="Настройки"
            onClick={() => openDialog('settings', settingsRef.current)}
          >
            <img className="profile-icon-btn__img" src={BRAND_ICONS.gear} alt="" aria-hidden="true" draggable={false} />
          </button>
        </div>
      </header>

      <section className="profile-hero" aria-label="Профиль игрока">
        <div className="profile-hero__mig" aria-hidden="true">
          <img src={MIG_HERO_SRC} alt="" draggable={false} />
        </div>
        <div className="profile-hero__card">
          <div className="profile-hero__identity">
            <div className="profile-hero__avatar" aria-hidden="true">
              {playerName.trim().charAt(0).toUpperCase() || '?'}
            </div>
            <div className="profile-hero__text">
              <div className="profile-hero__name-row">
                <h2 className="profile-hero__name">{playerName}</h2>
                <button
                  ref={editRef}
                  type="button"
                  className="profile-icon-btn profile-icon-btn--sm"
                  aria-label="Редактировать имя"
                  onClick={() => openDialog('edit', editRef.current)}
                >
                  <img className="profile-icon-btn__img" src={BRAND_ICONS.edit} alt="" aria-hidden="true" draggable={false} />
                </button>
              </div>
              <p className="profile-hero__subtitle">{PLAYER_SUBTITLE}</p>
            </div>
          </div>

          <div
            className="profile-level"
            aria-label={`Уровень ${state.level}, опыт ${xpLabel(state)}`}
          >
            <div className="profile-level__head">
              <span className="profile-level__label">
                Уровень {state.level}
              </span>
              <span className="profile-level__xp">
                {xpNow.toLocaleString('ru-RU')} /{' '}
                {xpMax.toLocaleString('ru-RU')}
              </span>
            </div>
            <div
              className="profile-level__track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={xpMax}
              aria-valuenow={xpNow}
              aria-label="Прогресс опыта"
            >
              <span
                className="profile-level__fill"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <FamilyEntryCard />

      <nav className="profile-shortcuts" aria-label="Быстрые разделы">
        <button
          type="button"
          className="profile-shortcut"
          onClick={onOpenPet}
        >
          <span className="profile-shortcut__icon" aria-hidden="true">
            <img src={BRAND_ICONS.paw} alt="" draggable={false} />
          </span>
          <span className="profile-shortcut__label">Мой питомец</span>
        </button>
        <button
          type="button"
          className="profile-shortcut"
          onClick={onOpenAchievements}
        >
          <span className="profile-shortcut__icon" aria-hidden="true">
            <img src={BRAND_ICONS.trophy} alt="" draggable={false} />
          </span>
          <span className="profile-shortcut__label">Награды</span>
        </button>
        <button
          type="button"
          className="profile-shortcut"
          onClick={(event) =>
            openDialog('purchases', event.currentTarget)
          }
        >
          <span className="profile-shortcut__icon" aria-hidden="true">
            <img src={BRAND_ICONS.bag} alt="" draggable={false} />
          </span>
          <span className="profile-shortcut__label">Покупки</span>
        </button>
        <button
          type="button"
          className="profile-shortcut"
          onClick={(event) => {
            statsReturnRef.current = event.currentTarget
            setShowStats(true)
          }}
        >
          <span className="profile-shortcut__icon" aria-hidden="true">
            <img src={BRAND_ICONS.stats} alt="" draggable={false} />
          </span>
          <span className="profile-shortcut__label">Статистика</span>
        </button>
      </nav>

      <section className="profile-card profile-progress" aria-labelledby="progress-heading">
        <div className="profile-card__head">
          <h2 id="progress-heading" className="profile-card__title">
            Прогресс
          </h2>
          <button
            type="button"
            className="profile-link"
            aria-label="Открыть статистику"
            onClick={(event) => {
              statsReturnRef.current = event.currentTarget
              setShowStats(true)
            }}
          >
            Подробнее ›
          </button>
        </div>
        <ul className="profile-progress__stats">
          <li>
            <img
              className="profile-progress__icon"
              src={BRAND_ICONS.bolt}
              alt=""
              draggable={false}
              aria-hidden="true"
            />
            <span className="profile-progress__key">Бонусы</span>
            <span className="profile-progress__value">
              {state.bonuses}
            </span>
          </li>
          <li>
            <img
              className="profile-progress__icon"
              src={BRAND_ICONS.trophy}
              alt=""
              draggable={false}
              aria-hidden="true"
            />
            <span className="profile-progress__key">Значки</span>
            <span className="profile-progress__value">
              {achievementsDone} из {achievementsTotal}
            </span>
          </li>
        </ul>
      </section>

      <section
        className="profile-card profile-purchases"
        aria-labelledby="purchases-heading"
      >
        <div className="profile-card__head">
          <div className="profile-card__title-row">
            <h2 id="purchases-heading" className="profile-card__title">
              История покупок
            </h2>
          </div>
          <button
            ref={allPurchasesRef}
            type="button"
            className="profile-link"
            onClick={() => openDialog('purchases', allPurchasesRef.current)}
          >
            Все
          </button>
        </div>
        <PurchaseRows items={previewPurchases} showAmount onSelect={setDetail} />
      </section>
      </>
      )}

      <Modal
        open={dialog === 'edit'}
        title={modalTitle}
        onClose={closeDialog}
        returnFocusRef={returnFocusRef}
      >
        {dialog === 'edit' ? (
          <div className="profile-edit">
            <label className="profile-edit__label" htmlFor="profile-name-input">
              Как вас зовут?
            </label>
            <input
              id="profile-name-input"
              className="profile-edit__input"
              type="text"
              value={draftName}
              maxLength={NAME_MAX}
              autoComplete="nickname"
              onChange={(event) => {
                setDraftName(event.target.value)
                setNameError('')
              }}
            />
            {nameError ? (
              <p className="profile-edit__error" role="alert">
                {nameError}
              </p>
            ) : (
              <p className="profile-edit__hint">
                От {NAME_MIN} до {NAME_MAX} символов
              </p>
            )}
            <div className="profile-edit__actions">
              <button
                type="button"
                className="profile-btn profile-btn--ghost"
                onClick={closeDialog}
              >
                Отмена
              </button>
              <button
                type="button"
                className="profile-btn"
                onClick={saveName}
              >
                Сохранить
              </button>
            </div>
          </div>
        ) : null}

      </Modal>

      <PurchaseDetailSheet item={detail} onClose={() => setDetail(null)} />

      <Modal
        open={showHelp}
        title="Помощь взрослого"
        onClose={() => setShowHelp(false)}
      >
        <div className="fx-detail">
          <p className="fx-detail__note">
            Если что-то кажется странным — покажи экран взрослому. Код из СМС и
            PIN никому не сообщают, даже «сотруднику банка».
          </p>
          <button type="button" className="fx-btn" onClick={() => setShowHelp(false)}>
            Понятно
          </button>
        </div>
      </Modal>

      <StatsDialog
        open={showStats}
        state={state}
        onClose={() => setShowStats(false)}
        returnFocusRef={statsReturnRef}
      />
    </div>
  )
}
