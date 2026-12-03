import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import migJump from '../assets/Mig-mascot/Originals/jump.png'
import { MIG_HERO_SRC } from '../game/migMascot'
import type { GameController } from '../game/useGameState'
import { getMapKey, isInsideYakutia } from '../map/config'
import {
  CATEGORY_LABEL,
  FILTERS,
  TERMINAL_CATALOG,
  getPlaceById,
} from '../map/catalog'
import { BADGE_CATALOG, WARDROBE_CATALOG } from '../map/catalog'
import {
  requestForegroundFix,
  startLocationWatch,
  type WatchHandle,
} from '../map/geolocation'
import { queryPlaces } from '../map/placeQuery'
import {
  hasBadge,
  hasOutfit,
  rewardNote,
  type PaymentOutcome,
} from '../map/rewards'
import type { MapFilterId, UserFix } from '../map/types'
import { useMapGl } from '../map/useMapGl'
import {
  KidsYakutskMap,
  type KidsMapController,
} from '../kidsmap/KidsYakutskMap'
import { twoGisRouteUrl } from '../kidsmap/twogis'
import { getPartnerService } from '../services/partner'
import { BRAND_ICONS } from '../ui/brandIcons'
import './MapScreen.css'
import './MapKids.css'

/** 3D category icons from the Figma map filters. */
const CATEGORY_ICON: Record<MapFilterId, string> = {
  all: BRAND_ICONS.map,
  school: BRAND_ICONS.school,
  museum: BRAND_ICONS.museum,
  cinema: BRAND_ICONS.cinema,
  park: BRAND_ICONS.tree,
  cafe: BRAND_ICONS.coffee,
  shop: BRAND_ICONS.shop,
  entertainment: BRAND_ICONS.game,
}

type Celebration = {
  kind: 'visit' | 'purchase'
  placeTitle: string
  badgeTitle: string | null
  itemTitle: string | null
}

type MapScreenProps = {
  game: GameController
  onOpenWardrobe?: () => void
  onOpenRewards?: () => void
}

const MapCanvas = memo(function MapCanvas({
  containerRef,
  hidden = false,
}: {
  containerRef: RefObject<HTMLDivElement | null>
  hidden?: boolean
}) {
  return (
    <div
      ref={containerRef}
      className="map-canvas__surface"
      hidden={hidden}
      aria-hidden={hidden || undefined}
    />
  )
})

export function MapScreen({
  game,
  onOpenWardrobe,
  onOpenRewards,
}: MapScreenProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [userFix, setUserFix] = useState<UserFix | null>(null)
  const [followUser, setFollowUser] = useState(false)
  const [locatorOn, setLocatorOn] = useState(false)
  const [geoMessage, setGeoMessage] = useState('')
  const [retryToken, setRetryToken] = useState(0)
  const [payBusy, setPayBusy] = useState(false)
  const [cardNote, setCardNote] = useState('')
  const [celebration, setCelebration] = useState<Celebration | null>(null)
  const [filter, setFilter] = useState<MapFilterId>('all')
  const [listOnly, setListOnly] = useState(false)
  /** Built-in kids map is the default; 2GIS is an optional live layer. */
  const has2gisKey = getMapKey().length > 0
  /** Built-in kids map is the default; 2GIS is an optional live layer. */
  const [engine, setEngine] = useState<'kids' | '2gis'>('kids')
  const [kidsBearing, setKidsBearing] = useState(0)
  const kidsRef = useRef<KidsMapController | null>(null)

  const watchRef = useRef<WatchHandle | null>(null)
  const locatorEnabledRef = useRef(false)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  const places = useMemo(
    () =>
      queryPlaces(TERMINAL_CATALOG, {
        regionId: 'yakutsk',
        category: filter,
      }),
    [filter],
  )

  const selected = selectedId ? getPlaceById(selectedId) : undefined

  const stopWatch = useCallback(() => {
    watchRef.current?.stop()
    watchRef.current = null
  }, [])

  const clearLocator = useCallback(() => {
    locatorEnabledRef.current = false
    setLocatorOn(false)
    setFollowUser(false)
    setUserFix(null)
    stopWatch()
  }, [stopWatch])

  const onUserDrag = useCallback(() => {
    setFollowUser(false)
  }, [])

  const onMarkerClick = useCallback((placeId: string) => {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    setSelectedId(placeId)
    setCardNote('')
  }, [])

  const mapGl = useMapGl({
    places,
    userFix,
    followUser,
    onMarkerClick,
    onUserDrag,
    retryToken,
    enabled: engine === '2gis' && !listOnly,
  })
  const live2gis = engine === '2gis' && mapGl.status.kind === 'ready'

  // 2GIS failed (key, network…) → quietly return to the built-in kids map.
  useEffect(() => {
    if (engine === '2gis' && mapGl.status.kind === 'error') {
      setEngine('kids')
      setGeoMessage('2ГИС не отвечает — включили детскую карту')
    }
  }, [engine, mapGl.status.kind])

  const interactiveFailed = listOnly

  const centerOn = useCallback(
    (lng: number, lat: number, zoom?: number) => {
      if (engine === '2gis') mapGl.centerOn(lng, lat, zoom)
      else kidsRef.current?.centerOn(lng, lat, zoom)
    },
    [engine, mapGl],
  )
  const zoomBy = (delta: number) =>
    live2gis ? mapGl.zoomBy(delta) : kidsRef.current?.zoomBy(delta)
  const resetNorth = () =>
    live2gis ? mapGl.resetNorth() : kidsRef.current?.resetNorth()
  const bearing = live2gis ? mapGl.rotation : kidsBearing

  const applyFix = useCallback((fix: UserFix, weak: boolean) => {
    // Keep only the current fix — no movement trail.
    setUserFix(fix)
    if (!weak && !isInsideYakutia(fix.longitude, fix.latitude)) {
      setGeoMessage('Ты далеко от Якутска')
    } else {
      setGeoMessage('')
    }
  }, [])

  const startWatching = useCallback(() => {
    stopWatch()
    watchRef.current = startLocationWatch(
      (fix, weak) => applyFix(fix, weak),
      (kind, message) => {
        setGeoMessage(message)
        if (kind === 'denied') {
          clearLocator()
        }
      },
    )
  }, [applyFix, clearLocator, stopWatch])

  const handleLocate = useCallback(async () => {
    setGeoMessage('')
    const result = await requestForegroundFix()
    if (!result.ok) {
      setGeoMessage(result.message)
      clearLocator()
      return
    }
    applyFix(result.fix, result.weak)
    locatorEnabledRef.current = true
    setLocatorOn(true)
    setFollowUser(true)
    centerOn(result.fix.longitude, result.fix.latitude, 14)
    startWatching()
  }, [applyFix, centerOn, clearLocator, startWatching])

  useEffect(() => {
    return () => {
      locatorEnabledRef.current = false
      stopWatch()
    }
  }, [stopWatch])

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      if (!locatorEnabledRef.current) return
      if (watchRef.current) return
      startWatching()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [startWatching])

  // Short hints disappear on their own — the map stays clean.
  useEffect(() => {
    if (!geoMessage) return
    const t = window.setTimeout(() => setGeoMessage(''), 3500)
    return () => window.clearTimeout(t)
  }, [geoMessage])

  const toggleLocate = () => {
    if (locatorOn) {
      clearLocator()
      return
    }
    void handleLocate()
  }

  const closeCard = () => {
    setSelectedId(null)
    setCardNote('')
  }

  const openPlace = (placeId: string) => {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    setSelectedId(placeId)
    setCardNote('')
    const place = getPlaceById(placeId)
    if (place && !interactiveFailed) {
      centerOn(place.longitude, place.latitude, 15)
    }
  }

  const celebrate = (kind: Celebration['kind']) => {
    if (!selected) return
    const rule = selected.rewardRule
    const badgeId =
      rule.kind === 'first_purchase' || rule.kind === 'verified_visit'
        ? rule.badgeId
        : null
    const itemIds =
      rule.kind === 'first_purchase'
        ? rule.unlockItemIds
        : rule.kind === 'verified_visit'
          ? (rule.unlockItemIds ?? [])
          : []
    setCelebration({
      kind,
      placeTitle: selected.title,
      badgeTitle: badgeId ? (BADGE_CATALOG[badgeId]?.title ?? null) : null,
      itemTitle: itemIds[0] ? (WARDROBE_CATALOG[itemIds[0]]?.title ?? null) : null,
    })
    closeCard()
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }

  const runPlacePayment = async (outcome: PaymentOutcome) => {
    if (!selected || payBusy) return
    setPayBusy(true)
    // Unique tx id → PaymentService (demo provider only).
    const transactionId = `map-${selected.terminalId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const result = game.completePlacePurchase(
      selected,
      outcome,
      transactionId,
    )
    setPayBusy(false)
    if (result.ok && outcome === 'approved') {
      celebrate('purchase')
      return
    }
    setCardNote(rewardNote(result))
  }

  const runVisit = async () => {
    if (!selected) return
    const partner = getPartnerService()
    let fix = userFix
    if (!partner.isDemo && !fix) {
      // Server check needs one location fix (it is not stored on the server).
      setCardNote('Проверяем, где ты…')
      const result = await requestForegroundFix()
      if (!result.ok) {
        setCardNote(result.message)
        return
      }
      fix = result.fix
    }
    const attestation = await partner.requestVisitAttestation?.({
      organizationId: selected.placeId,
      proximity: fix
        ? {
            longitude: fix.longitude,
            latitude: fix.latitude,
            accuracyM: fix.accuracyM,
          }
        : undefined,
    })
    if (attestation && attestation.ok === false && !attestation.demo) {
      setCardNote(attestation.reason)
      return
    }
    const eventId = `visit:${selected.terminalId}:demo:v1`
    const result = game.completeVerifiedVisit(selected, eventId)
    if (result.ok) {
      celebrate('visit')
      return
    }
    setCardNote(rewardNote(result))
  }

  const rewardUnlocked = (() => {
    if (!selected) return false
    const rule = selected.rewardRule
    if (rule.kind === 'first_purchase') {
      return (
        hasBadge(game.state, rule.badgeId) &&
        rule.unlockItemIds.every((id) => hasOutfit(game.state, id))
      )
    }
    if (rule.kind === 'verified_visit') {
      const items = rule.unlockItemIds ?? []
      return (
        hasBadge(game.state, rule.badgeId) &&
        items.every((id) => hasOutfit(game.state, id))
      )
    }
    return false
  })()

  const wardrobeUnlocked =
    !!selected &&
    ((selected.rewardRule.kind === 'first_purchase' &&
      selected.rewardRule.unlockItemIds.some((id) =>
        hasOutfit(game.state, id),
      )) ||
      (selected.rewardRule.kind === 'verified_visit' &&
        (selected.rewardRule.unlockItemIds ?? []).some((id) =>
          hasOutfit(game.state, id),
        )))

  const showMapSurface = !interactiveFailed
  const showSpin = engine === 'kids' || live2gis

  if (celebration) {
    return (
      <div className="map-screen kmap-win">
        <div className="kmap-win__hero" aria-hidden="true">
          <span className="kmap-win__dot kmap-win__dot--y" />
          <span className="kmap-win__dot kmap-win__dot--p" />
          <span className="kmap-win__dash" />
          <span className="kmap-win__circle" />
          <img src={migJump} alt="" draggable={false} />
        </div>
        <h1 className="kmap-win__title">
          {celebration.kind === 'visit' ? 'Ура! Визит отмечен' : 'Ура! Оплата прошла'}
        </h1>
        <p className="kmap-win__place">{celebration.placeTitle}</p>
        {celebration.badgeTitle ? (
          <div className="kmap-win__card kmap-win__card--badge">
            <span aria-hidden="true">🏆</span>
            <div>
              <strong>Значок «{celebration.badgeTitle}»</strong>
              <p>Уже в твоей коллекции</p>
            </div>
          </div>
        ) : null}
        {celebration.itemTitle ? (
          <div className="kmap-win__card kmap-win__card--item">
            <img src={MIG_HERO_SRC} alt="" aria-hidden="true" draggable={false} />
            <div>
              <strong>{celebration.itemTitle}</strong>
              <p>Примерь его в гардеробе</p>
            </div>
          </div>
        ) : null}
        <div className="kmap-win__actions">
          {celebration.itemTitle && onOpenWardrobe ? (
            <button
              type="button"
              className="kmap-btn"
              onClick={() => {
                setCelebration(null)
                onOpenWardrobe()
              }}
            >
              Примерить образ
            </button>
          ) : (
            <button
              type="button"
              className="kmap-btn"
              onClick={() => setCelebration(null)}
            >
              К карте
            </button>
          )}
          <button
            type="button"
            className="kmap-btn kmap-btn--ghost"
            onClick={() => {
              setCelebration(null)
              onOpenRewards?.()
            }}
          >
            Награды
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="map-screen map-screen--kids kmap">
      <header className="kmap-head">
        <img
          className="kmap-head__pet"
          src={MIG_HERO_SRC}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
        />
        <div className="kmap-head__text">
          <h1>Карта приключений</h1>
          <p>Жми на весёлые значки над зданиями — там награды!</p>
        </div>
      </header>

      <div className="kmap-filters" role="toolbar" aria-label="Категории">
        <button
          type="button"
          className={['kmap-chip', 'kmap-chip--here', locatorOn ? 'is-on' : '']
            .filter(Boolean)
            .join(' ')}
          aria-pressed={locatorOn}
          onClick={toggleLocate}
        >
          <span aria-hidden="true">📍</span>
          Я здесь!
        </button>
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={['kmap-chip', filter === item.id ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            <img src={CATEGORY_ICON[item.id]} alt="" aria-hidden="true" draggable={false} />
            {item.label}
          </button>
        ))}
      </div>

      {showMapSurface ? (
        <div className="kmap-stage">
          <div className="map-canvas map-canvas--kids" aria-label="Карта Якутска">
            {engine === 'kids' ? (
              <KidsYakutskMap
                controllerRef={kidsRef}
                places={places}
                userFix={userFix}
                followUser={followUser}
                selectedId={selectedId}
                onMarkerClick={onMarkerClick}
                onUserDrag={onUserDrag}
                onBearingChange={setKidsBearing}
              />
            ) : null}
            <MapCanvas containerRef={mapGl.containerRef} hidden={engine !== '2gis'} />
            {engine === '2gis' && mapGl.status.kind === 'loading' ? (
              <div className="map-overlay kmap-overlay" role="status">
                <img src={BRAND_ICONS.map} alt="" aria-hidden="true" />
                Подключаем 2ГИС…
              </div>
            ) : null}
          </div>

          {showSpin ? (
            <div className="kmap-spin">
              <button
                type="button"
                className="kmap-round kmap-compass"
                aria-label="Повернуть на север"
                title="На север"
                onClick={resetNorth}
              >
                <svg
                  viewBox="0 0 40 40"
                  width="34"
                  height="34"
                  aria-hidden="true"
                  style={{ transform: `rotate(${-bearing}deg)` }}
                >
                  <path d="M20 4 L27 21 L20 18 L13 21 Z" fill="#FF5A5F" />
                  <path d="M20 36 L13 19 L20 22 L27 19 Z" fill="#B9C4CF" />
                  <circle cx="20" cy="20" r="3" fill="#fff" stroke="#12C33A" strokeWidth="2" />
                </svg>
              </button>
              {has2gisKey ? (
                <button
                  type="button"
                  className={['kmap-round', 'kmap-engine', engine === '2gis' ? 'is-on' : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={engine === '2gis'}
                  aria-label={engine === '2gis' ? 'Вернуть детскую карту' : 'Показать карту 2ГИС'}
                  title={engine === '2gis' ? 'Детская карта' : 'Карта 2ГИС'}
                  onClick={() => {
                    setEngine((e) => (e === '2gis' ? 'kids' : '2gis'))
                    setRetryToken((n) => n + 1)
                  }}
                >
                  2ГИС
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="kmap-tools">
            <button
              type="button"
              className={['kmap-round', locatorOn ? 'is-on' : ''].filter(Boolean).join(' ')}
              aria-label="Я здесь"
              aria-pressed={locatorOn}
              onClick={toggleLocate}
            >
              <img src={BRAND_ICONS.location} alt="" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="kmap-round"
              aria-label="Приблизить"
              onClick={() => zoomBy(1)}
            >
              +
            </button>
            <button
              type="button"
              className="kmap-round"
              aria-label="Отдалить"
              onClick={() => zoomBy(-1)}
            >
              −
            </button>
            <button
              type="button"
              className="kmap-round"
              aria-label="Список"
              onClick={() => setListOnly(true)}
            >
              <img src={BRAND_ICONS.book} alt="" aria-hidden="true" />
            </button>
          </div>

          {geoMessage ? (
            <p className="kmap-toast" role="status">
              {geoMessage}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="kmap-list" role="list" aria-label="Места">
          <button
            type="button"
            className="kmap-btn kmap-btn--ghost"
            onClick={() => setListOnly(false)}
          >
            <img src={BRAND_ICONS.map} alt="" aria-hidden="true" /> На карту
          </button>
          {places.map((place) => (
            <button
              key={place.placeId}
              type="button"
              role="listitem"
              className="kmap-list__item"
              onClick={() => openPlace(place.placeId)}
            >
              <img src={CATEGORY_ICON[place.category]} alt="" aria-hidden="true" />
              <span>
                <strong>{place.title}</strong>
                <em>{place.address}</em>
              </span>
            </button>
          ))}
        </div>
      )}

        {selected ? (
          <div className="kmap-card">
            <div className="kmap-card__top">
              <h2 className="kmap-card__title">{selected.title}</h2>
              <span
                className={
                  selected.terminalStatus === 'available'
                    ? 'kmap-card__status'
                    : 'kmap-card__status is-off'
                }
              >
                {selected.terminalStatus === 'available' ? 'Доступно' : 'Закрыто'}
              </span>
              <button
                type="button"
                className="kmap-card__close"
                aria-label="Закрыть"
                onClick={closeCard}
              >
                ×
              </button>
            </div>
            <p className="kmap-card__address">
              {CATEGORY_LABEL[selected.category]} · {selected.address}
            </p>

            <div className="kmap-card__reward">
              <img src={rewardUnlocked ? BRAND_ICONS.check : BRAND_ICONS.trophy} alt="" aria-hidden="true" />
              <span>{selected.rewardPreview}</span>
            </div>

            {cardNote ? (
              <p className="kmap-card__note" role="status">
                {cardNote}
              </p>
            ) : null}

            <div className="kmap-card__actions">
              {selected.rewardRule.kind === 'first_purchase' &&
              selected.terminalStatus === 'available' ? (
                <>
                  <button
                    type="button"
                    className="kmap-btn"
                    disabled={payBusy}
                    onClick={() => void runPlacePayment('approved')}
                  >
                    Оплатить улыбкой
                  </button>
                  <button
                    type="button"
                    className="kmap-btn kmap-btn--ghost kmap-btn--demo"
                    disabled={payBusy}
                    onClick={() => void runPlacePayment('declined')}
                  >
                    Отклонить
                  </button>
                  <button
                    type="button"
                    className="kmap-btn kmap-btn--ghost kmap-btn--demo"
                    disabled={payBusy}
                    onClick={() => void runPlacePayment('canceled')}
                  >
                    Отменить
                  </button>
                </>
              ) : null}

              {selected.rewardRule.kind === 'verified_visit' &&
              selected.terminalStatus === 'available' ? (
                <button
                  type="button"
                  className="kmap-btn"
                  onClick={() => void runVisit()}
                >
                  Отметить визит
                </button>
              ) : null}

              {selected.terminalStatus !== 'available' ? (
                <p className="kmap-card__note">Сейчас здесь закрыто</p>
              ) : null}

              <a
                className="kmap-btn kmap-btn--ghost"
                href={twoGisRouteUrl(selected.longitude, selected.latitude)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Маршрут
              </a>

              {wardrobeUnlocked && onOpenWardrobe ? (
                <button
                  type="button"
                  className="kmap-btn kmap-btn--ghost"
                  onClick={() => {
                    closeCard()
                    onOpenWardrobe()
                  }}
                >
                  Открыть гардероб
                </button>
              ) : null}

              {selected.badgeId &&
              hasBadge(game.state, selected.badgeId) &&
              onOpenRewards ? (
                <button
                  type="button"
                  className="kmap-btn kmap-btn--ghost"
                  onClick={() => {
                    closeCard()
                    onOpenRewards()
                  }}
                >
                  Мои награды
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
    </div>
  )
}
