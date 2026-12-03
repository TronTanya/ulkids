import { useEffect, useState } from 'react'
import { ApiError, adoptRecoveryCode, getRecoveryCode, isApiEnabled } from './client'
import { PENDING_RESTORE_KEY, flushProgressBackup } from './progressSync'

const VERSION_KEY = 'ulybka.api.progressVersion.v1'

/**
 * Settings block: cloud save + recovery code to move progress to a new phone.
 * Hidden when the app runs without a backend.
 */
export function CloudSave() {
  const [code, setCode] = useState('')
  const [input, setInput] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isApiEnabled()) return
    let alive = true
    getRecoveryCode()
      .then((c) => alive && setCode(c))
      .catch(() => alive && setNote('Сервер сейчас недоступен — прогресс сохраняется на телефоне'))
    return () => {
      alive = false
    }
  }, [])

  if (!isApiEnabled()) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setNote('Код скопирован. Сохрани его — он переносит прогресс на новый телефон.')
    } catch {
      setNote('Не получилось скопировать — выдели код и скопируй вручную')
    }
  }

  const restore = async () => {
    if (!input.trim()) return
    setBusy(true)
    setNote('')
    try {
      const res = await adoptRecoveryCode(input)
      // Applied on the next start (the running game flushes its state on unload).
      localStorage.setItem(PENDING_RESTORE_KEY, JSON.stringify(res.state))
      localStorage.setItem(VERSION_KEY, String(res.version))
      window.location.reload()
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      setNote(
        status === 404
          ? 'Для этого кода ещё нет сохранения'
          : status === 401 || status === 400
            ? 'Код не подошёл — проверь, что он скопирован полностью'
            : 'Нет связи с сервером — попробуй позже',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="cloud-save">
      <p className="settings-row__label">Сохранение в облаке</p>
      <p className="settings-row__hint">
        Прогресс сам сохраняется на сервере. Чтобы перенести его на новый телефон, введи там этот код.
      </p>
      <div className="cloud-save__row">
        <input className="cloud-save__code" readOnly value={code} aria-label="Код восстановления" />
        <button type="button" className="ui-btn ui-btn--secondary" disabled={!code} onClick={() => void copy()}>
          Скопировать
        </button>
      </div>
      <button type="button" className="ui-btn ui-btn--secondary" onClick={() => {
        flushProgressBackup()
        setNote('Сохраняем…')
        window.setTimeout(() => setNote('Сохранено'), 1200)
      }}>
        Сохранить сейчас
      </button>
      <div className="cloud-save__row">
        <input
          className="cloud-save__code"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Код со старого телефона"
          aria-label="Ввести код восстановления"
        />
        <button type="button" className="ui-btn" disabled={busy || !input.trim()} onClick={() => void restore()}>
          Восстановить
        </button>
      </div>
      {note ? (
        <p className="settings-row__hint" role="status">
          {note}
        </p>
      ) : null}
    </div>
  )
}
