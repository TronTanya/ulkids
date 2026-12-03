import { useMemo, useRef, useState } from 'react'
import { MIG_HERO_SRC } from '../game/migMascot'
import { AppHeader } from '../components/AppHeader'
import { FamilyEntryCard } from '../family/FamilyPage'
import { HomeLevelPill } from '../components/HomeLevelPill'
import { Modal } from '../components/Modal'
import { PurchaseRows } from '../components/PurchaseRows'
import { UiState } from '../components/UiState'
import { StatsDialog } from '../components/StatsDialog'
import {
  HOME_PAY_AMOUNT_KOPECKS,
  HOME_PAY_ICON,
  HOME_PAY_PLACE_TITLE,
  HOME_PAY_TERMINAL_ID,
  HOME_PAY_TITLE,
  getHomePayPlace,
  homePayAmountLabel,
  previewHomeMealGain,
  type HomePaymentPhase,
} from '../home/smilePayment'
import type { PaymentOutcome } from '../map/rewards'
import {
  formatRub,
  listAllPurchases,
  purchaseWhenLabel,
  type PurchaseRecord,
} from '../profile/purchases'
import type { GameController } from '../game/useGameState'
import { xpToNextLevel } from '../game/xp'
import {
  getPaymentService,
  type DemoSettlementMode,
} from '../services/payment'
import { loadPlayerName } from '../profile/profilePrefs'
import migLaugh from '../assets/Mig-mascot/Originals/laugh.png'
import migSad from '../assets/Mig-mascot/Originals/sad.png'
import './HomeScreen.css'

type HomeScreenProps = {
  game: GameController
  onOpenProfile?: () => void
}

export function HomeScreen({ game, onOpenProfile }: HomeScreenProps) {
  const { state, completeHomePayment, completeHomePaymentMode, xpProgress } =
    game
  // Newest-first: the preview shows the two most recent payments.
  const all = useMemo(() => listAllPurchases(state), [state])

  const [phase, setPhase] = useState<HomePaymentPhase>('idle')
  const [txId, setTxId] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState('')
  const [energyNote, setEnergyNote] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [showStats, setShowStats] = useState(false)
  const [detail, setDetail] = useState<PurchaseRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  const historyBtnRef = useRef<HTMLButtonElement | null>(null)
  const detailReturnRef = useRef<HTMLElement | null>(null)
  const payReturnRef = useRef<HTMLElement | null>(null)
  const levelReturnRef = useRef<HTMLElement | null>(null)

  const mealPreview = previewHomeMealGain(state)
  const xpMax = xpToNextLevel(state.level)
  const xpCurrent = state.xp ?? Math.round(xpProgress * xpMax)

  const payPlace = getHomePayPlace()
  const playerName = loadPlayerName()
  const mood: 'idle' | 'happy' | 'sad' =
    phase === 'approved'
      ? 'happy'
      : phase === 'declined' || phase === 'failed'
        ? 'sad'
        : 'idle'
  const heroSrc =
    mood === 'happy' ? migLaugh : mood === 'sad' ? migSad : MIG_HERO_SRC
  const heroSpeech =
    mood === 'happy'
      ? 'Мрр, как вкусно! Спасибо!'
      : mood === 'sad'
        ? 'Ничего страшного, я рядом'
        : `Привет, ${playerName}! Как твои дела?`
  const historyPreview = all.slice(0, 2)

  const openConfirm = (opener: HTMLElement | null) => {
    payReturnRef.current = opener
    const place = getHomePayPlace()
    const tx = getPaymentService().create({
      source: 'home',
      terminalId: HOME_PAY_TERMINAL_ID,
      locationId: place?.placeId ?? 'place-school-26',
      placeTitle: HOME_PAY_PLACE_TITLE,
      title: HOME_PAY_TITLE,
      icon: HOME_PAY_ICON,
      amountKopecks: HOME_PAY_AMOUNT_KOPECKS,
    })
    setTxId(tx.transactionId)
    setPhase('confirm')
    setStatusNote('')
    setEnergyNote('')
  }

  const closePaySheet = () => {
    if (busy) return
    if (txId && phase === 'confirm') {
      getPaymentService().settleDemoSync(txId, 'cancel')
    }
    setPhase((prev) => (prev === 'pending' || prev === 'confirm' ? 'idle' : prev))
    setTxId(null)
  }

  const startPending = () => {
    if (!txId || busy) return
    const svc = getPaymentService()
    svc.confirmAmount(txId)
    svc.markPending(txId)
    setPhase('pending')
  }

  const finishMode = (mode: DemoSettlementMode) => {
    if (!txId || busy) return
    setBusy(true)
    const result =
      mode === 'approve' || mode === 'decline' || mode === 'cancel'
        ? completeHomePayment(
            (mode === 'approve'
              ? 'approved'
              : mode === 'cancel'
                ? 'canceled'
                : 'declined') as PaymentOutcome,
            txId,
          )
        : completeHomePaymentMode(mode, txId)
    setBusy(false)
    if (result.ok) {
      setPhase('approved')
      setEnergyNote(result.energyLabel)
      setStatusNote(result.message)
      setTxId(null)
      return
    }
    if (result.canceled) {
      setPhase('idle')
      setStatusNote('')
      setEnergyNote('')
      setTxId(null)
      return
    }
    setPhase(result.failed ? 'failed' : 'declined')
    setStatusNote(result.reason)
    setEnergyNote('')
    setTxId(null)
  }

  const finishOutcome = (outcome: PaymentOutcome) => {
    finishMode(
      outcome === 'approved'
        ? 'approve'
        : outcome === 'canceled'
          ? 'cancel'
          : 'decline',
    )
  }

  return (
    <div className="home-screen">
      <AppHeader
        onProfileClick={onOpenProfile}
        center={
          <HomeLevelPill
            level={state.level}
            xp={xpCurrent}
            xpMax={xpMax}
            onClick={() => {
              levelReturnRef.current =
                document.activeElement instanceof HTMLElement
                  ? document.activeElement
                  : null
              setShowStats(true)
            }}
          />
        }
      />

      <section
        className={`home-hero home-hero--${mood}`}
        aria-label="Оплата улыбкой"
      >
        <img
          src={heroSrc}
          alt=""
          aria-hidden="true"
          className="home-hero__pet"
          draggable={false}
        />
        <p className="home-hero__speech">{heroSpeech}</p>
        <div className="home-hero__terminal" aria-hidden="true">
          <span className="home-hero__terminal-screen">☺</span>
          <span className="home-hero__terminal-base" />
        </div>
      </section>

      <section
        className={`home-info home-info--${mood}`}
        aria-live="polite"
        aria-atomic="true"
      >
        <span className="home-info__icon" aria-hidden="true">
          {mood === 'happy' ? '✓' : mood === 'sad' ? '!' : '😊'}
        </span>
        <div className="home-info__text">
          <strong>
            {mood === 'happy'
              ? 'Ура! Все получилось!'
              : mood === 'sad'
                ? 'Не получилось, попробуем ещё раз?'
                : 'Оплата улыбкой'}
          </strong>
          <p>
            {mood === 'happy' ? (
              <>
                <span aria-hidden="true">⚡ </span>
                {energyNote || mealPreview.label}
              </>
            ) : mood === 'sad' ? (
              'Деньги не списались. Не выходит — попроси помочь взрослому'
            ) : (
              'Встань у терминала и улыбнись — без карты и телефона'
            )}
          </p>
        </div>
      </section>

      <button
        type="button"
        className="home-btn home-hero__cta"
        onClick={(e) => openConfirm(e.currentTarget)}
      >
        {mood === 'happy'
          ? 'Оплатить ещё раз'
          : mood === 'sad'
            ? 'Попробовать ещё раз'
            : 'Оплатить улыбкой'}
      </button>

      {mood === 'sad' ? (
        <button
          type="button"
          className="home-btn home-btn--outline"
          onClick={() => setShowHelp(true)}
        >
          <span aria-hidden="true">🛡</span> Попросить помощь взрослого
        </button>
      ) : null}

      {mood === 'happy' && statusNote ? (
        <section className="home-achievement">
          <span className="home-achievement__icon" aria-hidden="true">
            🏆
          </span>
          <div>
            <strong>Готово!</strong>
            <p>{statusNote}</p>
          </div>
        </section>
      ) : null}

      <FamilyEntryCard />

      <section className="home-history" aria-labelledby="home-history-heading">
        <div className="home-history__head">
          <h2 id="home-history-heading">История оплат</h2>
          <button
            ref={historyBtnRef}
            type="button"
            className="home-link"
            onClick={() => setShowHistory(true)}
          >
            Смотреть все ›
          </button>
        </div>
        {historyPreview.length === 0 ? (
          <UiState
            kind="empty"
            title="Пока нет оплат"
            text="После оплаты улыбкой история появится здесь."
          />
        ) : (
          <PurchaseRows
            items={historyPreview}
            showAmount
            onSelect={(item) => setDetail(item)}
          />
        )}
      </section>

      <Modal
        open={phase === 'confirm' || phase === 'pending'}
        title={phase === 'pending' ? 'Смотри в камеру' : 'Оплата улыбкой'}
        onClose={closePaySheet}
        returnFocusRef={payReturnRef}
        placement="bottom"
      >
        <div className="home-pay">
          {phase === 'pending' ? (
            <div className="home-pay__camera">
              <span className="home-pay__lens" aria-hidden="true">
                😊
              </span>
              <div>
                <strong>Улыбнись!</strong>
                <p>Сберкот проверяет оплату — это пара секунд</p>
              </div>
            </div>
          ) : null}
          <div className="home-pay__row">
            <span className="home-pay__icon" aria-hidden="true">
              {HOME_PAY_ICON}
            </span>
            <span className="home-pay__place">
              <strong>{HOME_PAY_PLACE_TITLE}</strong>
              <em>
                {payPlace?.title ?? 'Школа'} • {HOME_PAY_TITLE}
              </em>
            </span>
            <span className="home-pay__amount">{homePayAmountLabel()}</span>
          </div>
          {phase === 'confirm' ? (
            <>
              <p className="home-pay__gain">
                <span aria-hidden="true">⚡</span> Начислим {mealPreview.label}
              </p>
              <p className="home-pay__hint">
                Проверь сумму и название на экране терминала — и только потом
                подтверждай.
              </p>
              <div className="home-pay__actions">
                <button
                  type="button"
                  className="home-btn"
                  disabled={busy}
                  onClick={startPending}
                >
                  Подтвердить
                </button>
                <button
                  type="button"
                  className="home-btn home-btn--ghost"
                  disabled={busy}
                  onClick={closePaySheet}
                >
                  Отмена
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="home-pay__actions">
                <button
                  type="button"
                  className="home-btn"
                  disabled={busy}
                  onClick={() => finishOutcome('approved')}
                >
                  Я улыбаюсь!
                </button>
                <button
                  type="button"
                  className="home-btn home-btn--ghost"
                  disabled={busy}
                  onClick={() => finishOutcome('declined')}
                >
                  Не получается
                </button>
              </div>
              <div className="home-pay__demo" aria-label="Демо-исходы оплаты">
                <span>Демо:</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => finishOutcome('canceled')}
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => finishMode('network_error')}
                >
                  Ошибка сети
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => finishMode('timeout')}
                >
                  Таймаут
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      <Modal
        open={showHelp}
        title="Помощь взрослого"
        onClose={() => setShowHelp(false)}
      >
        <div className="home-pay">
          <p className="home-pay__hint">
            Покажи этот экран взрослому или кассиру. Деньги не списались —
            можно спокойно попробовать ещё раз вместе.
          </p>
          {statusNote ? <p className="home-pay__hint">{statusNote}</p> : null}
          <button
            type="button"
            className="home-btn"
            onClick={() => setShowHelp(false)}
          >
            Понятно
          </button>
        </div>
      </Modal>

      <Modal
        open={showHistory}
        title="История покупок"
        onClose={() => setShowHistory(false)}
        returnFocusRef={historyBtnRef}
      >
        <div className="home-history-full">
          <p className="home-history-full__note">
            Общая история с профилем.
          </p>
          <PurchaseRows items={all} showAmount onSelect={(item) => setDetail(item)} />
        </div>
      </Modal>

      <Modal
        open={!!detail}
        title={detail?.title ?? 'Покупка'}
        onClose={() => setDetail(null)}
        returnFocusRef={detailReturnRef}
      >
        {detail ? (
          <div className="home-detail">
            <p>
              <span aria-hidden="true">{detail.icon} </span>
              {detail.placeTitle ?? detail.method}
            </p>
            {typeof detail.amountKopecks === 'number' ? (
              <p>
                <strong>Сумма:</strong> {formatRub(detail.amountKopecks)}
              </p>
            ) : null}
            <p>
              <strong>Когда:</strong> {purchaseWhenLabel(detail)}
            </p>
            <p>
              <strong>Награда:</strong> {detail.rewardLabel}
            </p>
            <button
              type="button"
              className="home-btn home-btn--ghost"
              onClick={() => setDetail(null)}
            >
              Закрыть
            </button>
          </div>
        ) : null}
      </Modal>

      <StatsDialog
        open={showStats}
        state={state}
        onClose={() => setShowStats(false)}
        returnFocusRef={levelReturnRef}
      />
    </div>
  )
}
