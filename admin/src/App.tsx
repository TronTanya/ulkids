import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchStats, loadToken, saveToken } from './api'
import type { AdminStats, AdminTab, RecentEvent } from './types'
import './App.css'

function formatDay(day: string): string {
  const parts = day.split('-')
  if (parts.length !== 3) return day
  return `${parts[2]}.${parts[1]}`
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function eventTitle(event: RecentEvent): string {
  if (event.type === 'smile_pay') return 'Оплата улыбкой'
  return 'Вход в приложение'
}

function eventAppLabel(app: RecentEvent['app']): string {
  return app === 'adult' ? 'Улыбка' : 'Улыбка Kids'
}

function Login({
  initial,
  error,
  onSubmit,
  onDemo,
}: {
  initial: string
  error: string | null
  onSubmit: (token: string) => void
  onDemo: () => void
}) {
  const [token, setToken] = useState(initial)
  return (
    <div className="login">
      <form
        className="login__card"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit(token.trim())
        }}
      >
        <div className="brand" style={{ marginBottom: 18 }}>
          <div className="brand__mark" aria-hidden>
            ☺
          </div>
          <div>
            <h1 className="login__title">Улыбка · Админ</h1>
          </div>
        </div>
        <p className="login__text">
          Сводка по двум приложениям: сколько раз заходили и сколько раз
          оплачивали улыбкой (биометрия).
        </p>
        {error ? <p className="error">{error}</p> : null}
        <label className="login__label" htmlFor="admin-password">
          Пароль
        </label>
        <input
          id="admin-password"
          className="login__input"
          type="password"
          autoComplete="current-password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Пароль администратора"
        />
        <div className="login__actions">
          <button className="btn btn--primary" type="submit">
            Войти
          </button>
          <button className="btn btn--ghost" type="button" onClick={onDemo}>
            Демо без сервера
          </button>
        </div>
      </form>
    </div>
  )
}

function Chart({ stats }: { stats: AdminStats }) {
  const max = Math.max(
    1,
    ...stats.series.flatMap((d) => [d.opens.total, d.smilePays.total]),
  )
  return (
    <section className="panel">
      <div className="panel__head">
        <h2 className="panel__title">14 дней</h2>
        <p className="panel__hint">Входы и оплаты улыбкой</p>
      </div>
      <div className="chart" role="img" aria-label="График входов и оплат за 14 дней">
        {stats.series.map((day) => (
          <div className="chart__col" key={day.day}>
            <div className="chart__bars">
              <div
                className="chart__bar chart__bar--opens"
                style={{ height: `${Math.max(4, (day.opens.total / max) * 100)}%` }}
                title={`Входы: ${day.opens.total}`}
              />
              <div
                className="chart__bar chart__bar--pays"
                style={{ height: `${Math.max(4, (day.smilePays.total / max) * 100)}%` }}
                title={`Оплаты: ${day.smilePays.total}`}
              />
            </div>
            <span className="chart__label">{formatDay(day.day)}</span>
          </div>
        ))}
      </div>
      <div className="legend">
        <span className="legend__item">
          <span className="legend__swatch legend__swatch--opens" />
          Входы
        </span>
        <span className="legend__item">
          <span className="legend__swatch legend__swatch--pays" />
          Оплаты улыбкой
        </span>
      </div>
    </section>
  )
}

function Overview({ stats }: { stats: AdminStats }) {
  return (
    <>
      <div className="kpi-grid">
        <article className="kpi kpi--accent">
          <p className="kpi__label">Входы сегодня</p>
          <p className="kpi__value">{stats.opens.today.total}</p>
          <p className="kpi__meta">
            Adult {stats.opens.today.adult} · Kids {stats.opens.today.kids}
          </p>
        </article>
        <article className="kpi">
          <p className="kpi__label">Оплаты улыбкой сегодня</p>
          <p className="kpi__value">{stats.smilePays.today.total}</p>
          <p className="kpi__meta">
            Adult {stats.smilePays.today.adult} · Kids {stats.smilePays.today.kids}
          </p>
        </article>
        <article className="kpi">
          <p className="kpi__label">Устройства 24ч</p>
          <p className="kpi__value">{stats.devices.active24h}</p>
          <p className="kpi__meta">Всего {stats.devices.total}</p>
        </article>
        <article className="kpi">
          <p className="kpi__label">Семьи</p>
          <p className="kpi__value">{stats.families.total}</p>
          <p className="kpi__meta">Связано Adult↔Kids: {stats.families.linked}</p>
        </article>
      </div>
      <Chart stats={stats} />
      <section className="panel">
        <div className="panel__head">
          <h2 className="panel__title">За всё время</h2>
          <p className="panel__hint">Накопительные метрики</p>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Входы</span>
          <span className="stat-row__value">{stats.opens.all.total}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Оплаты улыбкой</span>
          <span className="stat-row__value">{stats.smilePays.all.total}</span>
        </div>
      </section>
    </>
  )
}

function AppsView({ stats }: { stats: AdminStats }) {
  return (
    <div className="apps-grid">
      <article className="app-card">
        <span className="app-card__badge">Adult</span>
        <h2 className="app-card__title">Улыбка</h2>
        <p className="app-card__desc">
          Взрослое приложение: оплата улыбкой у партнёров, бонусы и семья.
        </p>
        <div className="stat-row">
          <span className="stat-row__label">Входы сегодня</span>
          <span className="stat-row__value">{stats.opens.today.adult}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Входы всего</span>
          <span className="stat-row__value">{stats.opens.all.adult}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Оплаты улыбкой сегодня</span>
          <span className="stat-row__value">{stats.smilePays.today.adult}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Оплаты улыбкой всего</span>
          <span className="stat-row__value">{stats.smilePays.all.adult}</span>
        </div>
      </article>
      <article className="app-card">
        <span className="app-card__badge app-card__badge--kids">Kids</span>
        <h2 className="app-card__title">Улыбка Kids</h2>
        <p className="app-card__desc">
          Детское приложение: питомец, карта приключений и семейные квесты.
        </p>
        <div className="stat-row">
          <span className="stat-row__label">Входы сегодня</span>
          <span className="stat-row__value">{stats.opens.today.kids}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Входы всего</span>
          <span className="stat-row__value">{stats.opens.all.kids}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Оплаты улыбкой сегодня</span>
          <span className="stat-row__value">{stats.smilePays.today.kids}</span>
        </div>
        <div className="stat-row">
          <span className="stat-row__label">Оплаты улыбкой всего</span>
          <span className="stat-row__value">{stats.smilePays.all.kids}</span>
        </div>
      </article>
    </div>
  )
}

function EventsView({ stats }: { stats: AdminStats }) {
  if (stats.recent.length === 0) {
    return (
      <section className="panel">
        <p className="empty">Пока нет событий. Откройте приложения или сделайте оплату улыбкой.</p>
      </section>
    )
  }
  return (
    <section className="panel">
      <div className="panel__head">
        <h2 className="panel__title">Лента</h2>
        <p className="panel__hint">Последние входы и оплаты</p>
      </div>
      <ul className="events">
        {stats.recent.map((event) => (
          <li className="event" key={event.id}>
            <div
              className={`event__icon ${event.type === 'smile_pay' ? 'event__icon--pay' : ''}`}
              aria-hidden
            >
              {event.type === 'smile_pay' ? '☺' : '↗'}
            </div>
            <div>
              <p className="event__title">{eventTitle(event)}</p>
              <p className="event__meta">
                {eventAppLabel(event.app)}
                {event.placeId ? ` · ${event.placeId}` : ''}
              </p>
            </div>
            <time className="event__time" dateTime={new Date(event.createdAt).toISOString()}>
              {formatTime(event.createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function App() {
  const [token, setToken] = useState(() => loadToken())
  const [authed, setAuthed] = useState(() => Boolean(loadToken()))
  const [demoOnly, setDemoOnly] = useState(false)
  const [tab, setTab] = useState<AdminTab>('overview')
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [source, setSource] = useState<'live' | 'demo'>('demo')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const hasStatsRef = useRef(false)

  const refresh = useCallback(async (nextToken: string, forceDemo = false, silent = false) => {
    if (!silent) setLoading(true)
    if (!silent) setError(null)
    if (forceDemo) {
      const result = await fetchStats('')
      if (result.ok) {
        setStats(result.stats)
        hasStatsRef.current = true
        setSource('demo')
        setAuthed(true)
        setDemoOnly(true)
      }
      if (!silent) setLoading(false)
      return
    }
    const result = await fetchStats(nextToken)
    if (!result.ok) {
      setError(result.error)
      // Неверный пароль — на логин. Сетевой сбой при уже открытой панели — оставляем экран.
      if (result.error.includes('пароль') || result.error.includes('токен') || !hasStatsRef.current) {
        setAuthed(false)
      }
      if (!silent) setLoading(false)
      return
    }
    setStats(result.stats)
    hasStatsRef.current = true
    setSource(result.source)
    setAuthed(true)
    setDemoOnly(false)
    if (!silent) setLoading(false)
  }, [])

  useEffect(() => {
    if (!authed) return
    void refresh(demoOnly ? '' : token, demoOnly, false)
    const id = window.setInterval(() => {
      void refresh(demoOnly ? '' : token, demoOnly, true)
    }, 30_000)
    return () => window.clearInterval(id)
  }, [authed, demoOnly, token, refresh])

  const tabs = useMemo(
    () =>
      [
        { id: 'overview' as const, label: 'Обзор' },
        { id: 'apps' as const, label: 'Приложения' },
        { id: 'events' as const, label: 'События' },
      ] as const,
    [],
  )

  if (!authed || !stats) {
    return (
      <Login
        initial={token}
        error={error}
        onSubmit={(value) => {
          saveToken(value)
          setToken(value)
          void refresh(value)
        }}
        onDemo={() => {
          saveToken('')
          setToken('')
          void refresh('', true)
        }}
      />
    )
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand__mark" aria-hidden>
            ☺
          </div>
          <div>
            <h1 className="brand__title">Улыбка</h1>
            <p className="brand__sub">Админ-панель · Adult + Kids</p>
          </div>
        </div>
        {source === 'demo' && (
          <div className="source-pill">
            <span className="source-pill__dot" />
            Демо-режим{loading ? ' · обновление…' : ''}
          </div>
        )}
      </header>

      <div className="toolbar">
        <nav className="tabs" aria-label="Разделы">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tab ${tab === item.id ? 'tab--active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <button
          className="btn btn--ghost"
          type="button"
          onClick={() => {
            saveToken('')
            setToken('')
            setAuthed(false)
            setStats(null)
            setDemoOnly(false)
          }}
        >
          Выйти
        </button>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {tab === 'overview' ? <Overview stats={stats} /> : null}
      {tab === 'apps' ? <AppsView stats={stats} /> : null}
      {tab === 'events' ? <EventsView stats={stats} /> : null}
    </div>
  )
}
