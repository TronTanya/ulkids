import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Modal } from '../components/Modal'
import { migOutfitFront } from '../game/migMascot'
import { PageHeader, Row, Toggle } from '../screens/ProfilePages'
import { BRAND_ICONS } from '../ui/brandIcons'
import {
  notificationTimeLabel,
  type AppNotification,
  type NotificationKind,
} from './feed'
import { useNotifications } from './NotificationsContext'

const KIND_ICON: Record<Exclude<NotificationKind, 'pet'>, string> = {
  payment: '✓',
  achievement: '🏆',
  level: '⭐',
  task: '📚',
  family: '👨‍👧',
  welcome: '🐾',
}

function NotificationIcon({ kind }: { kind: NotificationKind }) {
  return (
    <span className={`fx-notif__icon fx-notif__icon--${kind}`} aria-hidden="true">
      {kind === 'pet' ? (
        <img src={migOutfitFront('hoodie')} alt="" draggable={false} />
      ) : (
        KIND_ICON[kind]
      )}
    </span>
  )
}

/* ── Bell with unread counter ───────────────────────────── */

export function NotificationBell({ className = 'notif-bell' }: { className?: string }) {
  const ctx = useNotifications()
  if (!ctx) return null
  const count = ctx.unreadCount
  return (
    <button
      type="button"
      className={count > 0 ? `${className} notif-bell--ring` : className}
      aria-label={count > 0 ? `Уведомления, новых: ${count}` : 'Уведомления'}
      onClick={ctx.openCenter}
    >
      <img
        key={`img-${count}`}
        className="notif-bell__img"
        src={BRAND_ICONS.bell}
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      {count > 0 ? (
        <span key={`badge-${count}`} className="notif-bell__badge" aria-hidden="true">
          {count > 9 ? '9+' : count}
        </span>
      ) : null}
    </button>
  )
}

/* ── In-app banner for fresh events ─────────────────────── */

export function NotificationToast() {
  const ctx = useNotifications()
  const toast = ctx?.toast
  if (!ctx || !toast) return null
  return (
    <div className="notif-toast" role="status" aria-live="polite">
      <button
        type="button"
        className="notif-toast__main"
        onClick={() => (toast.action ? ctx.activate(toast) : ctx.openCenter())}
      >
        <NotificationIcon kind={toast.kind} />
        <span className="notif-toast__text">
          <strong>{toast.title}</strong>
          <span>{toast.body}</span>
        </span>
      </button>
      <button
        type="button"
        className="notif-toast__close"
        aria-label="Скрыть уведомление"
        onClick={ctx.dismissToast}
      >
        ×
      </button>
    </div>
  )
}

/* ── Notification center page ───────────────────────────── */

function NotificationCard({
  item,
  unread,
  now,
  onActivate,
}: {
  item: AppNotification
  unread: boolean
  now: number
  onActivate: (item: AppNotification) => void
}) {
  return (
    <li>
      <button
        type="button"
        className={unread ? 'fx-notif is-unread' : 'fx-notif'}
        onClick={() => onActivate(item)}
      >
        <NotificationIcon kind={item.kind} />
        <span className="fx-notif__body">
          <strong>{item.title}</strong>
          <span>{item.body}</span>
          {item.at ? <em>{notificationTimeLabel(item.at, now)}</em> : null}
        </span>
        {unread ? <span className="fx-notif__dot" aria-label="Новое" /> : null}
      </button>
    </li>
  )
}

export function NotificationsCenter() {
  const ctx = useNotifications()
  const [unreadAtOpen] = useState(
    () => new Set(ctx ? ctx.items.filter((i) => ctx.isUnread(i.id)).map((i) => i.id) : []),
  )
  const [showSettings, setShowSettings] = useState(false)
  const settingsRef = useRef<HTMLButtonElement | null>(null)
  const markAllRead = ctx?.markAllRead

  // Opening the center reads everything; dots stay for this visit.
  useEffect(() => {
    markAllRead?.()
  }, [markAllRead])

  useEffect(() => {
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }, [])

  if (!ctx) return null
  const fresh = ctx.items.filter((i) => unreadAtOpen.has(i.id))
  const earlier = ctx.items.filter((i) => !unreadAtOpen.has(i.id))

  return (
    <div className="fx-page notif-center">
      <div className="notif-center__head">
        <PageHeader title="Уведомления" onBack={ctx.closeCenter} />
        <button
          ref={settingsRef}
          type="button"
          className="profile-icon-btn notif-center__gear"
          aria-label="Настройки уведомлений"
          onClick={() => setShowSettings(true)}
        >
          <img
            className="profile-icon-btn__img"
            src={BRAND_ICONS.gear}
            alt=""
            aria-hidden="true"
            draggable={false}
          />
        </button>
      </div>

      {fresh.length > 0 ? (
        <section className="notif-center__group">
          <h2 className="fx-group__title">Новые · {fresh.length}</h2>
          <ul className="fx-list fx-list--loose">
            {fresh.map((item) => (
              <NotificationCard
                key={item.id}
                item={item}
                unread
                now={ctx.now}
                onActivate={ctx.activate}
              />
            ))}
          </ul>
        </section>
      ) : (
        <p className="notif-center__empty">
          <span aria-hidden="true">🎉</span> Новых уведомлений нет — всё прочитано!
        </p>
      )}

      {earlier.length > 0 ? (
        <section className="notif-center__group">
          <h2 className="fx-group__title">Ранее</h2>
          <ul className="fx-list fx-list--loose">
            {earlier.map((item) => (
              <NotificationCard
                key={item.id}
                item={item}
                unread={false}
                now={ctx.now}
                onActivate={ctx.activate}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <NotificationSettingsSheet
        open={showSettings}
        onClose={() => setShowSettings(false)}
        returnFocusRef={settingsRef}
      />
    </div>
  )
}

/* ── Settings sheet ─────────────────────────────────────── */

function SettingToggle({
  icon,
  tone,
  title,
  hint,
  enabled,
  onChange,
}: {
  icon: string
  tone: string
  title: string
  hint: string
  enabled: boolean
  onChange: (next: boolean) => void
}) {
  const id = useId()
  return (
    <Row
      icon={icon}
      tone={tone}
      title={title}
      hint={hint}
      titleId={id}
      trailing={<Toggle enabled={enabled} labelId={id} onChange={onChange} />}
    />
  )
}

function systemHint(
  supported: boolean,
  permission: NotificationPermission | 'unsupported',
  enabled: boolean,
): string {
  if (!supported) return 'Этот браузер не умеет показывать уведомления'
  if (permission === 'denied') return 'Запрещено в настройках браузера'
  return enabled ? 'Системные оповещения, пока веб-приложение открыто' : 'Попросим разрешение у телефона'
}

export function NotificationSettingsSheet({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}) {
  const ctx = useNotifications()
  if (!ctx) return null
  const { prefs, setCategory } = ctx
  return (
    <Modal
      open={open}
      title="Настройки уведомлений"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      placement="bottom"
    >
      <div className="notif-settings">
        <h3 className="fx-group__title">О чём рассказывать</h3>
        <div className="fx-card">
          <SettingToggle
            icon="✓"
            tone="green"
            title="Покупки"
            hint="Оплаты улыбкой и награды за них"
            enabled={prefs.payments}
            onChange={(v) => setCategory('payments', v)}
          />
          <SettingToggle
            icon="🏆"
            tone="yellow"
            title="Награды"
            hint="Достижения, значки и новые уровни"
            enabled={prefs.rewards}
            onChange={(v) => setCategory('rewards', v)}
          />
          <SettingToggle
            icon="🐾"
            tone="pink"
            title="Котик зовёт"
            hint="Когда котик голоден, устал или скучает"
            enabled={prefs.pet}
            onChange={(v) => setCategory('pet', v)}
          />
          <SettingToggle
            icon="📚"
            tone="blue"
            title="Задания дня"
            hint="Напоминание про новые вопросы"
            enabled={prefs.tasks}
            onChange={(v) => setCategory('tasks', v)}
          />
          <SettingToggle
            icon="👨‍👧"
            tone="violet"
            title="Семья"
            hint="Квесты и новости от взрослых"
            enabled={prefs.family}
            onChange={(v) => setCategory('family', v)}
          />
        </div>

        <h3 className="fx-group__title">На телефоне</h3>
        <div className="fx-card">
          <SettingToggle
            icon="📱"
            tone="violet"
            title="Уведомления на экране"
            hint={systemHint(ctx.systemSupported, ctx.systemPermission, ctx.systemEnabled)}
            enabled={ctx.systemEnabled}
            onChange={(v) => void ctx.setSystemEnabled(v)}
          />
        </div>
        <button type="button" className="fx-btn fx-btn--ghost notif-settings__test" onClick={ctx.sendTest}>
          Проверить уведомление
        </button>
      </div>
    </Modal>
  )
}
