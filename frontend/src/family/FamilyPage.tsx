import { useEffect, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
import { MIG_HERO_SRC } from '../game/migMascot'
import { loadPlayerName } from '../profile/profilePrefs'
import { PageHeader } from '../screens/ProfilePages'
import { SBER_FAMILY_ID, type FamilyQuest, type FamilySnapshot } from './api'
import { useFamily } from './FamilyContext'
import { FamilyPushSetting } from './FamilyPushSetting'

function initial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

function JoinForm() {
  const family = useFamily()!
  const [code, setCode] = useState('')
  const [name, setName] = useState(loadPlayerName)
  const ready = /^\d{6}$/.test(code) && name.trim().length > 0

  return (
    <>
      <div className="fam-hero">
        <img src={MIG_HERO_SRC} alt="" aria-hidden="true" draggable={false} />
        <div>
          <h2>Квесты вместе с семьёй</h2>
          <p>Выполняйте задания вдвоём с мамой или папой и получайте бонусы.</p>
        </div>
      </div>

      <ol className="fam-steps">
        <li>Взрослый открывает приложение «Улыбка»</li>
        <li>
          Заходит в <b>Профиль → Семья</b> и нажимает «Создать семью по коду»
        </li>
        <li>Говорит тебе код из 6 цифр</li>
      </ol>

      <form
        className="fx-card fx-card--pad fam-join"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) void family.join(code, name)
        }}
      >
        <label className="fam-field">
          <span>Код семьи</span>
          <input
            className="fam-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
        </label>
        <label className="fam-field">
          <span>Как тебя зовут</span>
          <input
            className="fam-input"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {family.error ? (
          <p className="fam-error" role="alert">
            {family.error}
          </p>
        ) : null}
        <button type="submit" className="fx-btn" disabled={!ready || family.busy}>
          {family.busy ? 'Подключаем…' : 'Подключиться'}
        </button>
      </form>
    </>
  )
}

function PartRow({
  who,
  task,
  doneAt,
  mine,
  onDone,
  busy,
}: {
  who: string
  task: string
  doneAt: number | null
  mine: boolean
  onDone?: () => void
  busy: boolean
}) {
  return (
    <div className={doneAt ? 'fam-part is-done' : 'fam-part'}>
      <span className="fam-part__mark" aria-hidden="true">
        {doneAt ? '✓' : mine ? '★' : '…'}
      </span>
      <span className="fam-part__text">
        <strong>{who}</strong>
        <span>{task}</span>
      </span>
      {mine && !doneAt && onDone ? (
        <button type="button" className="fam-part__btn" disabled={busy} onClick={onDone}>
          Готово!
        </button>
      ) : (
        <em className="fam-part__state">{doneAt ? 'Сделано' : 'Ждём'}</em>
      )}
    </div>
  )
}

function QuestCard({ quest, snapshot }: { quest: FamilyQuest; snapshot: FamilySnapshot }) {
  const family = useFamily()!
  const adult = snapshot.members.find((m) => m.role === 'parent')?.name ?? 'Взрослый'
  const iAmChild = snapshot.me.role === 'child'
  return (
    <article className="fam-quest" id={quest.id}>
      <header className="fam-quest__head">
        <span className="fam-quest__emoji" aria-hidden="true">
          {quest.emoji}
        </span>
        <div>
          <h3>{quest.title}</h3>
          <p>{quest.description}</p>
        </div>
        <span className="fam-quest__reward">+{quest.rewardBonuses} ⚡</span>
      </header>
      <PartRow
        who={iAmChild ? 'Ты' : (quest.child.by ?? 'Ребёнок')}
        task={quest.childTask}
        doneAt={quest.child.doneAt}
        mine={iAmChild}
        busy={family.busy}
        onDone={() => void family.completeMyPart(quest.id)}
      />
      <PartRow
        who={quest.parent.by ?? adult}
        task={quest.parentTask}
        doneAt={quest.parent.doneAt}
        mine={!iAmChild}
        busy={family.busy}
        onDone={() => void family.completeMyPart(quest.id)}
      />
    </article>
  )
}

function LinkedView({ snapshot }: { snapshot: FamilySnapshot }) {
  const family = useFamily()!
  const [picker, setPicker] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const pickerRef = useRef<HTMLButtonElement | null>(null)
  const active = snapshot.quests.filter((q) => q.status === 'active')
  const done = snapshot.quests.filter((q) => q.status === 'done')
  const activeIds = new Set(active.map((q) => q.templateId))

  useEffect(() => {
    const url = new URL(location.href)
    const questId = url.searchParams.get('quest')
    if (!questId) return
    document.getElementById(questId)?.scrollIntoView({ block: 'center' })
    url.searchParams.delete('quest')
    history.replaceState(history.state, '', url)
  }, [])

  return (
    <>
      <div className="fam-members" role="list" aria-label="Участники семьи">
        {snapshot.members.map((m) => (
          <span key={m.id} role="listitem" className={`fam-member fam-member--${m.role}`}>
            <span className="fam-member__avatar" aria-hidden="true">
              {initial(m.name)}
            </span>
            <span className="fam-member__name">
              {m.me ? `${m.name} (ты)` : m.name}
              <small>{m.role === 'parent' ? 'Взрослый' : 'Ребёнок'}</small>
            </span>
          </span>
        ))}
      </div>

      {snapshot.me.role === 'child' && snapshot.family.id !== SBER_FAMILY_ID && <FamilyPushSetting />}
      <h2 className="fx-group__title">Квесты сейчас</h2>
      {active.length === 0 ? (
        <p className="fam-empty">Пока нет квестов. Предложи взрослому что-нибудь интересное!</p>
      ) : (
        active.map((q) => <QuestCard key={q.id} quest={q} snapshot={snapshot} />)
      )}
      {family.error ? (
        <p className="fam-error" role="alert">
          {family.error}
        </p>
      ) : null}

      <button
        ref={pickerRef}
        type="button"
        className="fx-btn"
        onClick={() => setPicker(true)}
      >
        Предложить квест
      </button>

      {done.length > 0 ? (
        <>
          <h2 className="fx-group__title">Выполнено вместе · {done.length}</h2>
          <ul className="fam-done">
            {done.map((q) => (
              <li key={q.id} id={q.id}>
                <span aria-hidden="true">{q.emoji}</span>
                <strong>{q.title}</strong>
                <em>+{q.rewardBonuses} ⚡</em>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {family.offline ? <p className="fam-hint">Нет связи — покажем изменения, когда сеть вернётся.</p> : null}

      <button type="button" className="fam-leave" onClick={() => setConfirmLeave(true)}>
        Выйти из семьи
      </button>

      <Modal
        open={picker}
        title="Новый квест"
        onClose={() => setPicker(false)}
        returnFocusRef={pickerRef}
        placement="bottom"
      >
        <ul className="fam-templates">
          {family.templates.length === 0 ? <li className="fam-hint">Загружаем квесты…</li> : null}
          {family.templates.map((t) => {
            const running = activeIds.has(t.id)
            return (
              <li key={t.id}>
                <button
                  type="button"
                  className="fam-template"
                  disabled={running || family.busy}
                  onClick={async () => {
                    if (await family.startQuest(t.id)) setPicker(false)
                  }}
                >
                  <span className="fam-template__emoji" aria-hidden="true">
                    {t.emoji}
                  </span>
                  <span className="fam-template__text">
                    <strong>{t.title}</strong>
                    <span>{running ? 'Уже идёт' : t.description}</span>
                  </span>
                  <em>+{t.rewardBonuses} ⚡</em>
                </button>
              </li>
            )
          })}
        </ul>
        {family.error ? <p className="fam-error">{family.error}</p> : null}
      </Modal>

      <Modal open={confirmLeave} title="Выйти из семьи?" onClose={() => setConfirmLeave(false)}>
        <p className="fam-hint">Общие квесты пропадут, пока взрослый снова не даст код.</p>
        <div className="fam-confirm">
          <button type="button" className="fx-btn fx-btn--ghost" onClick={() => setConfirmLeave(false)}>
            Остаться
          </button>
          <button
            type="button"
            className="fx-btn fam-confirm__danger"
            onClick={async () => {
              await family.leave()
              setConfirmLeave(false)
            }}
          >
            Выйти
          </button>
        </div>
      </Modal>
    </>
  )
}

export function FamilyPage() {
  const family = useFamily()
  useEffect(() => {
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }, [])
  if (!family) return null
  return (
    <div className="fx-page fam-page">
      <PageHeader title="Моя семья" onBack={family.closePage} />
      {family.status === 'off' ? (
        <p className="fam-empty">
          Семейные квесты работают, когда приложение подключено к серверу «Улыбки».
        </p>
      ) : family.status === 'loading' ? (
        <p className="fam-hint">Загружаем семью…</p>
      ) : family.status === 'linked' && family.snapshot ? (
        <LinkedView snapshot={family.snapshot} />
      ) : (
        <JoinForm />
      )}
    </div>
  )
}

/** Compact entry card for Home / Profile. */
export function FamilyEntryCard() {
  const family = useFamily()
  if (!family || family.status === 'off') return null
  const linked = family.status === 'linked'
  const waiting =
    family.snapshot?.quests.filter((q) => q.status === 'active' && !q.child.doneAt).length ?? 0
  return (
    <button type="button" className="fam-entry" onClick={family.openPage}>
      <span className="fam-entry__icon" aria-hidden="true">
        👨‍👧
      </span>
      <span className="fam-entry__text">
        <strong>{linked ? 'Семейные квесты' : 'Подключи семью'}</strong>
        <span>
          {linked
            ? waiting > 0
              ? `Ждут тебя: ${waiting}`
              : 'Предложи новый квест взрослому'
            : 'Проходи квесты вместе с мамой или папой'}
        </span>
      </span>
      {waiting > 0 ? <span className="fam-entry__badge">{waiting}</span> : null}
      <span className="fam-entry__chev" aria-hidden="true">
        ›
      </span>
    </button>
  )
}
