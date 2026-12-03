import { useEffect, useState } from 'react'
import { apiRequest } from '../api/client'

type Settings = { publicKey: string; endpoint: string | null }
const workerPath = '/push-sw.js'

function supportsPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function applicationKey(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0))
}

export function FamilyPushSetting() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!supportsPush()) return
    let active = true
    void (async () => {
      const data = await apiRequest<Settings>('/v1/family/push', { auth: true })
      await navigator.serviceWorker.register(workerPath)
      const reg = await navigator.serviceWorker.ready
      const subscription = await reg.pushManager.getSubscription()
      if (!active) return
      setSettings(data)
      setRegistration(reg)
      setEnabled(Boolean(subscription && subscription.endpoint === data.endpoint && Notification.permission === 'granted'))
    })().catch(() => {
      if (active) setFeedback('Пуши сейчас недоступны.')
    })
    return () => { active = false }
  }, [])

  async function toggle() {
    if (!settings || !registration) return
    setBusy(true)
    setFeedback('')
    try {
      if (enabled) {
        await apiRequest('/v1/family/push', { method: 'PUT', auth: true, body: null })
        setEnabled(false)
        await (await registration.pushManager.getSubscription())?.unsubscribe()
        return
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationKey(settings.publicKey),
      })
      await apiRequest('/v1/family/push', { method: 'PUT', auth: true, body: subscription.toJSON() })
      setEnabled(true)
    } catch {
      setFeedback(Notification.permission === 'denied'
        ? 'Разреши уведомления в настройках браузера или телефона.'
        : 'Не удалось изменить настройку пушей. Попробуй ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  if (!supportsPush()) {
    return <p className="fam-hint">На iPhone добавь Kids на экран «Домой» и открой оттуда, чтобы включить пуши.</p>
  }
  return (
    <div>
      <button type="button" className="fx-btn fx-btn--ghost" disabled={!registration || busy}
        aria-pressed={enabled} onClick={() => void toggle()}>
        {enabled ? 'Выключить пуши о квестах' : 'Включить пуши о квестах'}
      </button>
      {feedback && <p className="fam-hint" role="status">{feedback}</p>}
    </div>
  )
}
