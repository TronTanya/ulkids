import { useMemo, useRef, useState } from 'react'
import { AppHeader } from '../components/AppHeader'
import { LevelBadge } from '../components/LevelBadge'
import migLaugh from '../assets/Mig-mascot/Originals/laugh.png'
import { Modal } from '../components/Modal'
import type { GameController } from '../game/useGameState'
import { BONUS_OFFERS, type BonusOfferId } from '../rewards/catalog'
import { xpToNextLevel } from '../game/xp'
import { previewExchange } from '../rewards/exchange'
import {
  listAllAchievements,
  listFeaturedAchievements,
  rewardsProgressSummary,
  type AchievementView,
} from '../rewards/progress'
import { UiState } from '../components/UiState'
import { PageHeader } from './ProfilePages'
import { BRAND_ICONS } from '../ui/brandIcons'
import './AchievementsScreen.css'

type AchievementsScreenProps = {
  game: GameController
  onOpenProfile?: () => void
  onOpenMap?: () => void
  onOpenPet?: () => void
  onOpenWardrobe?: () => void
  onOpenTask?: () => void
}

type ListFilter = 'all' | 'done' | 'open'

function StatusIcon({ status }: { status: AchievementView['status'] }) {
  if (status === 'done') {
    return (
      <span className="reward-status reward-status--done" aria-hidden="true">
        ✓
      </span>
    )
  }
  if (status === 'progress') {
    return (
      <span className="reward-status reward-status--progress" aria-hidden="true">
        …
      </span>
    )
  }
  return (
    <span className="reward-status reward-status--locked" aria-hidden="true">
      🔒
    </span>
  )
}

export function AchievementsScreen({
  game,
  onOpenProfile,
  onOpenMap,
  onOpenPet,
  onOpenWardrobe,
  onOpenTask,
}: AchievementsScreenProps) {
  const { state, exchangeBonus } = game
  const featured = useMemo(() => listFeaturedAchievements(state), [state])
  const summary = useMemo(() => rewardsProgressSummary(state), [state])
  const all = useMemo(() => listAllAchievements(state), [state])

  const [showAll, setShowAll] = useState(false)
  const [listFilter, setListFilter] = useState<ListFilter>('all')
  const [detail, setDetail] = useState<AchievementView | null>(null)
  const [showBonuses, setShowBonuses] = useState(false)
  const [bonusId, setBonusId] = useState<BonusOfferId | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const detailReturnRef = useRef<HTMLElement | null>(null)
  const giftReturnRef = useRef<HTMLElement | null>(null)
  const bonusReturnRef = useRef<HTMLElement | null>(null)

  const filteredAll = useMemo(() => {
    if (listFilter === 'done') return all.filter((a) => a.status === 'done')
    if (listFilter === 'open') return all.filter((a) => a.status !== 'done')
    return all
  }, [all, listFilter])

  const bonusPreview = bonusId ? previewExchange(state, bonusId) : null
  const doneCount = all.filter((a) => a.status === 'done').length
  const aheadCount = all.length - doneCount

  const renderCard = (item: AchievementView, page = false) => (
    <button
      key={item.id}
      type="button"
      className={[
        'reward-card',
        item.status === 'done' ? 'is-done' : '',
        item.status === 'locked' ? 'is-locked' : '',
        item.status !== 'done' && item.current > 0 ? 'is-progress' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={(e) => {
        detailReturnRef.current = e.currentTarget
        setDetail(item)
      }}
    >
      <span className="reward-card__mark" aria-hidden="true">
        {item.status === 'done' ? '✓' : item.current > 0 ? '⭐' : '🔒'}
      </span>
      <strong>{item.title}</strong>
      {item.status === 'done' ? (
        <span className="reward-card__received">
          {page && item.placeTitle ? `${item.placeTitle} • получено` : 'Получено'}
        </span>
      ) : (
        <>
          <span className="reward-card__meta">
            {page && item.kind === 'location'
              ? item.placeTitle ?? item.description
              : item.progressLabel}
          </span>
          {!page && item.target > 1 ? (
            <span className="reward-card__mini-bar" aria-hidden="true">
              <i
                style={{
                  width: `${Math.round((item.current / item.target) * 100)}%`,
                }}
              />
            </span>
          ) : null}
        </>
      )}
    </button>
  )

  const pageItems = (kind: AchievementView['kind']) =>
    filteredAll.filter((a) => a.kind === kind)

  const detailModal = (
    <>
      <Modal
        open={!!detail}
        title={detail?.title ?? 'Достижение'}
        onClose={() => setDetail(null)}
        returnFocusRef={detailReturnRef}
      >
        {detail ? (
          <div className="reward-detail">
            <p>{detail.description}</p>
            {detail.placeTitle ? (
              <p className="reward-detail__place">Локация: {detail.placeTitle}</p>
            ) : null}
            <p>
              <strong>Прогресс:</strong> {detail.progressLabel}
              {detail.target > 1 ? ` (${detail.current} из ${detail.target})` : ''}
            </p>
            <StatusIcon status={detail.status} />
            <div className="reward-detail__actions">
              {detail.status !== 'done' && detail.action !== 'none' ? (
                <button
                  type="button"
                  className="rewards-btn"
                  onClick={() => runAction(detail)}
                >
                  {detail.actionLabel}
                </button>
              ) : null}
              {detail.status === 'done' &&
              detail.kind === 'location' &&
              onOpenWardrobe ? (
                <button
                  type="button"
                  className="rewards-btn"
                  onClick={() => {
                    setDetail(null)
                    onOpenWardrobe()
                  }}
                >
                  Открыть гардероб
                </button>
              ) : null}
              <button
                type="button"
                className="rewards-btn rewards-btn--ghost"
                onClick={() => setDetail(null)}
              >
                Закрыть
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  )

  if (showAll) {
    return (
      <div className="rewards-screen rewards-screen--page">
        <div className="fx-page">
          <PageHeader title="Все награды" onBack={() => setShowAll(false)} />
          <div className="fx-chips" role="group" aria-label="Фильтр наград">
            <button
              type="button"
              className={['fx-chip fx-chip--done', listFilter === 'done' ? 'is-active' : ''].join(' ')}
              aria-pressed={listFilter === 'done'}
              onClick={() => setListFilter(listFilter === 'done' ? 'all' : 'done')}
            >
              Получено {doneCount}
            </button>
            <button
              type="button"
              className={['fx-chip', listFilter === 'open' ? 'is-active' : ''].join(' ')}
              aria-pressed={listFilter === 'open'}
              onClick={() => setListFilter(listFilter === 'open' ? 'all' : 'open')}
            >
              Впереди {aheadCount}
            </button>
          </div>
          {(['featured', 'location'] as const).map((kind) =>
            pageItems(kind).length > 0 ? (
              <section key={kind} className="fx-group">
                <h2 className="fx-section-title">
                  {kind === 'featured' ? 'Достижения' : 'Значки мест'}
                </h2>
                <div className="rewards-featured__grid">
                  {pageItems(kind).map((item) => renderCard(item, true))}
                </div>
              </section>
            ) : null,
          )}
          {filteredAll.length === 0 ? (
            <UiState
              kind="empty"
              title="Пока пусто"
              text="Выполни задания и оплаты, чтобы открыть награды."
            />
          ) : null}
        </div>
        {detailModal}
      </div>
    )
  }

  const runAction = (item: AchievementView) => {
    setDetail(null)
    if (item.action === 'map') onOpenMap?.()
    else if (item.action === 'pet') onOpenPet?.()
    else if (item.action === 'task') onOpenTask?.()
  }

  const onConfirmBonus = () => {
    if (!bonusId || busy) return
    setBusy(true)
    const result = exchangeBonus(bonusId)
    setBusy(false)
    if (!result.ok) {
      setNote(result.reason)
      return
    }
    setNote(result.message)
    setBonusId(null)
    if (bonusId === 'bonus-skin') {
      // Keep note; wardrobe link offered below when skin available later
    }
  }

  const xpMax = xpToNextLevel(state.level)
  const xpNow = state.xp ?? 0

  return (
    <div className="rewards-screen">
      <AppHeader onProfileClick={onOpenProfile} />

      <section className="rewards-level" aria-label="Уровень">
        <LevelBadge
          level={state.level}
          progress={xpMax > 0 ? xpNow / xpMax : 0}
        />
        <div className="rewards-level__body">
          <span className="rewards-level__bar" aria-hidden="true">
            <i
              style={{
                width: `${Math.round(Math.min(1, xpMax > 0 ? xpNow / xpMax : 0) * 100)}%`,
              }}
            />
          </span>
          <span className="rewards-level__text">
            {xpNow} / {xpMax} опыта • до уровня {state.level + 1} осталось{' '}
            {Math.max(0, xpMax - xpNow)}
          </span>
        </div>
      </section>

      <section className="rewards-banner" aria-label="Награды">
        <div className="rewards-banner__text">
          <h1>Награды</h1>
          <p>Твои достижения, значки и особые бонусы!</p>
        </div>
        <img
          className="rewards-banner__mig"
          src={migLaugh}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      </section>

      <section className="rewards-balance" aria-label="Баланс">
        <div className="rewards-balance__chip">
          <img
            className="rewards-balance__icon"
            src={BRAND_ICONS.bolt}
            alt=""
            draggable={false}
            aria-hidden="true"
          />
          <strong>{state.bonuses}</strong>
          <span>бонусов</span>
        </div>
        <button
          type="button"
          className="rewards-balance__gift"
          aria-label="Обменять бонусы"
          onClick={(e) => {
            giftReturnRef.current = e.currentTarget
            setShowBonuses(true)
            setNote('')
          }}
        >
          <img src={BRAND_ICONS.gift} alt="" aria-hidden="true" draggable={false} />
          <span>Обменять</span>
        </button>
      </section>

      {note ? (
        <p className="rewards-note" role="status">
          {note}
        </p>
      ) : null}

      <section className="rewards-progress-card" aria-label="Прогресс наград">
        <div className="rewards-progress-card__head">
          <h2>Прогресс наград</h2>
          <strong>{summary.label}</strong>
        </div>
        {summary.total === 0 ? (
          <p>Пока нет достижений</p>
        ) : (
          <div
            className="rewards-progress-card__bar"
            role="progressbar"
            aria-valuenow={summary.unlocked}
            aria-valuemin={0}
            aria-valuemax={summary.total}
          >
            <span style={{ width: `${Math.round(summary.ratio * 100)}%` }} />
          </div>
        )}
      </section>

      <section className="rewards-featured" aria-labelledby="featured-heading">
        <div className="rewards-section-head">
          <h2 id="featured-heading">Твои достижения</h2>
          <button
            type="button"
            className="rewards-link-btn"
            onClick={() => {
              setListFilter('all')
              setShowAll(true)
              document.querySelector('.app-main')?.scrollTo({ top: 0 })
            }}
          >
            Смотреть все
          </button>
        </div>
        <div className="rewards-featured__grid">
          {featured.map((item) => renderCard(item))}
        </div>
      </section>


      {detailModal}

      <Modal
        open={showBonuses}
        title="Обмен бонусов"
        onClose={() => setShowBonuses(false)}
        returnFocusRef={giftReturnRef}
        placement="bottom"
      >
        <div className="fx-exchange">
          <p className="fx-exchange__balance">
            <span aria-hidden="true">⚡</span> У тебя{' '}
            <strong>{state.bonuses} бонусов</strong>
          </p>
          {note ? (
            <p className="fx-exchange__note" role="status">
              {note}
            </p>
          ) : null}
          <ul className="fx-list">
            {[...BONUS_OFFERS]
              .sort((x, y) => Number(y.available) - Number(x.available))
              .map((offer) => {
                const preview = previewExchange(state, offer.id)
                const blocked = !offer.available
                  ? 'Скоро'
                  : preview?.blockedReason ?? null
                return (
                  <li key={offer.id} className="fx-offer">
                    <span className="fx-offer__body">
                      <strong>{offer.title}</strong>
                      <span>{offer.description}</span>
                      <em>{offer.priceBonuses} ⚡</em>
                    </span>
                    <button
                      type="button"
                      className={blocked ? 'fx-offer__btn is-off' : 'fx-offer__btn'}
                      disabled={!offer.available}
                      onClick={(e) => {
                        bonusReturnRef.current = e.currentTarget
                        setBonusId(offer.id)
                        setNote('')
                      }}
                    >
                      {blocked ?? 'Обменять'}
                    </button>
                  </li>
                )
              })}
          </ul>
        </div>
      </Modal>

      <Modal
        open={!!bonusId && !!bonusPreview}
        title={bonusPreview?.offer.title ?? 'Бонус'}
        onClose={() => setBonusId(null)}
        returnFocusRef={bonusReturnRef}
      >
        {bonusPreview ? (
          <div className="reward-detail">
            <p>{bonusPreview.offer.description}</p>
            <p>
              <strong>Цена:</strong> {bonusPreview.offer.priceBonuses} ⚡
            </p>
            <p>{bonusPreview.confirmHint}</p>
            {bonusPreview.blockedReason ? (
              <p className="reward-detail__warn" role="status">
                {bonusPreview.blockedReason}
              </p>
            ) : null}
            <div className="reward-detail__actions">
              {!bonusPreview.blockedReason ? (
                <button
                  type="button"
                  className="rewards-btn"
                  disabled={busy}
                  onClick={onConfirmBonus}
                >
                  Обменять
                </button>
              ) : null}
              <button
                type="button"
                className="rewards-btn rewards-btn--ghost"
                onClick={() => setBonusId(null)}
              >
                Отмена
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
