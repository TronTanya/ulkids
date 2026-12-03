import { useId, type ReactNode } from 'react'
import { Modal } from '../components/Modal'
import { formatRub, type PurchaseRecord } from '../profile/purchases'

/* ── Shared page chrome ─────────────────────────────────── */

export function PageHeader({
  title,
  onBack,
}: {
  title: string
  onBack: () => void
}) {
  return (
    <header className="fx-page__head">
      <button
        type="button"
        className="fx-page__back"
        aria-label="Назад"
        onClick={onBack}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path
            d="M15 5l-7 7 7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <h1 className="fx-page__title">{title}</h1>
    </header>
  )
}

/* ── Purchases ──────────────────────────────────────────── */

const DAY_MS = 86_400_000

function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** «Сегодня», «Вчера», weekday within a week, otherwise a date. */
export function dayGroupLabel(iso: string, now = Date.now()): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return 'Раньше'
  const diff = Math.round((startOfDay(now) - startOfDay(ms)) / DAY_MS)
  if (diff <= 0) return 'Сегодня'
  if (diff === 1) return 'Вчера'
  const date = new Date(ms)
  if (diff < 7) {
    const weekday = date.toLocaleDateString('ru-RU', { weekday: 'long' })
    return weekday.charAt(0).toUpperCase() + weekday.slice(1)
  }
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

export function purchaseTone(item: Pick<PurchaseRecord, 'icon' | 'title' | 'placeTitle'>): string {
  const text = `${item.icon} ${item.title} ${item.placeTitle ?? ''}`.toLowerCase()
  if (/☕|кофе|латте|coffee/.test(text)) return 'blue'
  if (/🏛|музей/.test(text)) return 'violet'
  if (/🎬|кино/.test(text)) return 'pink'
  if (/🍱|обед|столов|школ/.test(text)) return 'yellow'
  return 'green'
}

function timeOf(item: PurchaseRecord): string {
  const ms = Date.parse(item.at)
  if (!Number.isFinite(ms)) return item.timeLabel
  return new Date(ms).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function amountLabel(item: PurchaseRecord): string | null {
  return typeof item.amountKopecks === 'number'
    ? `−${formatRub(item.amountKopecks)}`
    : null
}

function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

export function PurchaseHistoryPage({
  items,
  onBack,
  onSelect,
}: {
  items: PurchaseRecord[]
  onBack: () => void
  onSelect: (item: PurchaseRecord) => void
}) {
  const now = Date.now()
  const week = items.filter((p) => {
    const ms = Date.parse(p.at)
    return Number.isFinite(ms) && now - ms < 7 * DAY_MS
  })
  const weekSum = week.reduce((sum, p) => sum + (p.amountKopecks ?? 0), 0)

  const groups: Array<{ label: string; items: PurchaseRecord[] }> = []
  for (const item of items) {
    const label = dayGroupLabel(item.at, now)
    const last = groups[groups.length - 1]
    if (last && last.label === label) last.items.push(item)
    else groups.push({ label, items: [item] })
  }

  return (
    <div className="fx-page">
      <PageHeader title="История покупок" onBack={onBack} />

      <section className="fx-week">
        <span className="fx-week__icon" aria-hidden="true">
          🛍
        </span>
        <span>
          <span className="fx-week__caption">За неделю</span>
          <strong className="fx-week__value">
            {week.length} {plural(week.length, 'покупка', 'покупки', 'покупок')}
            {weekSum > 0 ? ` · ${formatRub(weekSum)}` : ''}
          </strong>
        </span>
      </section>

      {groups.length === 0 ? (
        <p className="fx-page__empty">Покупок пока нет</p>
      ) : (
        groups.map((group) => (
          <section key={group.label} className="fx-group">
            <h2 className="fx-group__title">{group.label}</h2>
            <ul className="fx-list">
              {group.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="fx-buy"
                    onClick={() => onSelect(item)}
                  >
                    <span
                      className={`fx-buy__icon fx-tone--${purchaseTone(item)}`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="fx-buy__body">
                      <strong>{item.title}</strong>
                      <span>
                        {item.placeTitle ?? item.method} • {timeOf(item)}
                      </span>
                    </span>
                    <span className="fx-buy__right">
                      {amountLabel(item) ? (
                        <strong>{amountLabel(item)}</strong>
                      ) : null}
                      <span>{item.rewardLabel}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <p className="fx-page__foot">
        Все покупки оплачены улыбкой. Взрослые видят эту историю.
      </p>
    </div>
  )
}

export function PurchaseDetailSheet({
  item,
  onClose,
}: {
  item: PurchaseRecord | null
  onClose: () => void
}) {
  return (
    <Modal
      open={!!item}
      title={item?.title ?? 'Покупка'}
      onClose={onClose}
      placement="bottom"
    >
      {item ? (
        <div className="fx-detail">
          <div className="fx-detail__hero">
            <span
              className={`fx-buy__icon fx-detail__icon fx-tone--${purchaseTone(item)}`}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <strong>
              {typeof item.amountKopecks === 'number'
                ? formatRub(item.amountKopecks)
                : item.rewardLabel}
            </strong>
          </div>
          <dl className="fx-detail__rows">
            <div>
              <dt>Где</dt>
              <dd>{item.placeTitle ?? '—'}</dd>
            </div>
            <div>
              <dt>Когда</dt>
              <dd>
                {dayGroupLabel(item.at)}, {timeOf(item)}
              </dd>
            </div>
            <div>
              <dt>Способ</dt>
              <dd>{item.method}</dd>
            </div>
            <div>
              <dt>Награда</dt>
              <dd>{item.rewardLabel}</dd>
            </div>
          </dl>
          <p className="fx-detail__note">
            Что-то не так с покупкой? Попроси помочь взрослому.
          </p>
          <button type="button" className="fx-btn" onClick={onClose}>
            Закрыть
          </button>
        </div>
      ) : null}
    </Modal>
  )
}

/* ── Settings ───────────────────────────────────────────── */

export function Toggle({
  enabled,
  labelId,
  onChange,
}: {
  enabled: boolean
  labelId: string
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      className={['fx-switch', enabled ? 'is-on' : ''].filter(Boolean).join(' ')}
      role="switch"
      aria-checked={enabled}
      aria-labelledby={labelId}
      onClick={() => onChange(!enabled)}
    >
      <span className="fx-switch__knob" aria-hidden="true" />
    </button>
  )
}

export function Row({
  icon,
  tone,
  title,
  hint,
  trailing,
  onClick,
  titleId,
}: {
  icon: string
  tone: string
  title: string
  hint?: string
  trailing?: ReactNode
  onClick?: () => void
  titleId?: string
}) {
  const content = (
    <>
      <span className={`fx-row__icon fx-tone--${tone}`} aria-hidden="true">
        {icon}
      </span>
      <span className="fx-row__text">
        <strong id={titleId}>{title}</strong>
        {hint ? <span>{hint}</span> : null}
      </span>
      {trailing ?? (onClick ? (
        <span className="fx-row__chevron" aria-hidden="true">
          ›
        </span>
      ) : null)}
    </>
  )
  return onClick ? (
    <button type="button" className="fx-row" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="fx-row">{content}</div>
  )
}

export function SettingsPage({
  playerName,
  musicEnabled,
  onMusicEnabledChange,
  reduceMotion,
  onReduceMotionChange,
  onboardingCompleted,
  onReplayOnboarding,
  onEditName,
  onOpenNotifications,
  onOpenHelp,
  onBack,
  extra,
}: {
  playerName: string
  musicEnabled: boolean
  onMusicEnabledChange: (v: boolean) => void
  reduceMotion: boolean
  onReduceMotionChange: (v: boolean) => void
  onboardingCompleted: boolean
  onReplayOnboarding: () => void
  onEditName: () => void
  onOpenNotifications: () => void
  onOpenHelp: () => void
  onBack: () => void
  extra?: ReactNode
}) {
  const musicId = useId()
  const motionId = useId()
  return (
    <div className="fx-page">
      <PageHeader title="Настройки" onBack={onBack} />

      <h2 className="fx-group__title">Комната Мига</h2>
      <div className="fx-card">
        <Row
          icon="♫"
          tone="violet"
          title="Фоновая музыка"
          hint="Спокойный инструментальный цикл в комнате"
          titleId={musicId}
          trailing={
            <Toggle
              enabled={musicEnabled}
              labelId={musicId}
              onChange={onMusicEnabledChange}
            />
          }
        />
        <Row
          icon="✨"
          tone="blue"
          title="Меньше анимаций"
          hint="Отключает декоративные движения"
          titleId={motionId}
          trailing={
            <Toggle
              enabled={reduceMotion}
              labelId={motionId}
              onChange={onReduceMotionChange}
            />
          }
        />
      </div>

      <h2 className="fx-group__title">Профиль</h2>
      <div className="fx-card">
        <Row
          icon="👤"
          tone="yellow"
          title="Имя игрока"
          hint={playerName}
          onClick={onEditName}
        />
        <Row
          icon="🔔"
          tone="blue"
          title="Уведомления"
          hint="О покупках, наградах и Сберкоте"
          onClick={onOpenNotifications}
        />
        <Row
          icon="▶"
          tone="green"
          title={onboardingCompleted ? 'Повторить обучение' : 'Открыть обучение'}
          hint="Знакомство с Сберкотом"
          onClick={onReplayOnboarding}
        />
      </div>

      <h2 className="fx-group__title">Оплата и безопасность</h2>
      <div className="fx-card">
        <Row
          icon="😊"
          tone="green"
          title="Оплата улыбкой"
          hint="Включена • настроил взрослый"
          trailing={<span className="fx-badge">Вкл</span>}
        />
        <Row
          icon="🛡"
          tone="violet"
          title="Помощь"
          hint="Попросить помощь взрослого"
          onClick={onOpenHelp}
        />
      </div>

      <p className="fx-tip">
        <span aria-hidden="true">🛡</span> Код из СМС и PIN никому не сообщают.
        Если что-то кажется странным — попроси помочь взрослому.
      </p>

      {extra}
    </div>
  )
}
