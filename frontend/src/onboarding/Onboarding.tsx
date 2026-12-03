import { useId, useMemo, useState } from 'react'
import { MIG_HERO_SRC } from '../game/migMascot'
import {
  NAME_MAX,
  NAME_MIN,
  loadPlayerName,
  savePlayerName,
} from '../profile/profilePrefs'
import { ProgressMeter } from '../components/ProgressMeter'
import logoMark from '../assets/brand/logo-mark.png'
import './Onboarding.css'

const STEPS = 7

type OnboardingProps = {
  onComplete: () => void
  onSkip: () => void
}

export function Onboarding({ onComplete, onSkip }: OnboardingProps) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState(loadPlayerName)
  const [nameError, setNameError] = useState('')
  const [quizChoice, setQuizChoice] = useState<string | null>(null)
  const [quizOk, setQuizOk] = useState<boolean | null>(null)
  const titleId = useId()

  const progress = useMemo(() => (step + 1) / STEPS, [step])

  const finish = () => {
    const trimmed = name.trim()
    if (trimmed.length >= NAME_MIN) savePlayerName(trimmed)
    onComplete()
  }

  const goNext = () => {
    if (step === 2) {
      const trimmed = name.trim()
      if (trimmed.length < NAME_MIN || trimmed.length > NAME_MAX) {
        setNameError(`Имя: от ${NAME_MIN} до ${NAME_MAX} символов`)
        return
      }
      savePlayerName(trimmed)
      setNameError('')
    }
    if (step === 4 && quizOk !== true) {
      return
    }
    if (step >= STEPS - 1) {
      finish()
      return
    }
    setStep((s) => s + 1)
  }

  const canNext =
    step !== 4 || quizOk === true

  if (step === 0) {
    return (
      <div
        className="onboarding onboarding--welcome"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="onb-welcome">
          <div className="onb-welcome__hero">
            <div className="onb-welcome__brand">
              <img src={logoMark} alt="" aria-hidden="true" draggable={false} />
              <span className="onb-welcome__name">Улыбка</span>
              <span className="app-header__kids" aria-hidden="true">
                Kids
              </span>
            </div>
            <button
              type="button"
              className="onb-welcome__skip"
              onClick={onSkip}
            >
              Пропустить
            </button>
            <span className="onb-welcome__dot onb-welcome__dot--y" aria-hidden="true" />
            <span className="onb-welcome__dot onb-welcome__dot--p" aria-hidden="true" />
            <span className="onb-welcome__dot onb-welcome__dot--v" aria-hidden="true" />
            <span className="onb-welcome__circle" aria-hidden="true" />
            <img
              className="onb-welcome__mig"
              src={MIG_HERO_SRC}
              alt="Котёнок машет лапкой"
              draggable={false}
            />
          </div>
          <div className="onb-welcome__sheet">
            <h1 id={titleId} className="onb-welcome__title">
              Привет! Я Сберкот)
            </h1>
            <p className="onb-welcome__text">
              Твой улыбчивый цифровой питомец. Помогу платить улыбкой и разбираться в деньгах
            </p>
            <ul className="onb-welcome__list">
              <li>
                <span className="fx-tone--green" aria-hidden="true">😊</span>
                Плати улыбкой в школе и у партнёров
              </li>
              <li>
                <span className="fx-tone--yellow" aria-hidden="true">😸</span>
                Заботься обо мне и получай бонусы
              </li>
              <li>
                <span className="fx-tone--violet" aria-hidden="true">🏆</span>
                Открывай награды на карте Якутска
              </li>
            </ul>
            <button type="button" className="fx-btn onb-welcome__cta" onClick={goNext}>
              Давай начнём
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="onboarding"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="onboarding__safe">
        <header className="onboarding__top">
          <ProgressMeter
            value={progress}
            label={`Шаг ${step + 1} из ${STEPS}`}
            ariaLabel={`Прогресс знакомства: шаг ${step + 1} из ${STEPS}`}
          />
          <button
            type="button"
            className="ui-btn ui-btn--ghost onboarding__skip"
            onClick={onSkip}
          >
            Пропустить
          </button>
        </header>

        <div className="onboarding__body">

          {step === 1 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Познакомься с Сберкотом)
              </h1>
              <img
                className="onboarding__mascot"
                src={MIG_HERO_SRC}
                alt="Котёнок машет лапкой"
                draggable={false}
              />
              <p className="onboarding__text">
                Сберкот — твой друг. Корми, играй и копи бонусы вместе с ним
              </p>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Как тебя зовут?
              </h1>
              <p className="onboarding__text">
                Имя увидишь в профиле. Его можно изменить в настройках
              </p>
              <label className="onboarding__field">
                <span className="onboarding__field-label">Имя</span>
                <input
                  type="text"
                  value={name}
                  maxLength={NAME_MAX}
                  autoComplete="nickname"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {nameError ? (
                <p className="onboarding__error" role="alert">
                  {nameError}
                </p>
              ) : null}
            </>
          ) : null}

          {step === 3 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Три разных ресурса
              </h1>
              <ul className="onboarding__list">
                <li>
                  <strong>Энергия питомца</strong> — силы котика для игр и его ухода
                </li>
                <li>
                  <strong>Бонусы ⚡</strong> — виртуальная валюта за задания и заботу
                </li>
                <li>
                  <strong>XP / уровень</strong> — опыт роста в приложении
                </li>
              </ul>
              <p className="onboarding__text">
                Они не смешиваются: энергия ≠ бонусы ≠ опыт
              </p>
            </>
          ) : null}

          {step === 4 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Первое учебное задание
              </h1>
              <p className="onboarding__text">
                Код из СМС никому не называют. Что сделать, если просят код по телефону?
              </p>
              <div className="onboarding__choices" role="group" aria-label="Варианты">
                {[
                  {
                    id: 'give',
                    label: 'Назвать код — вдруг это банк',
                    ok: false,
                  },
                  {
                    id: 'official',
                    label: 'Завершить разговор и проверить с взрослым официально',
                    ok: true,
                  },
                  {
                    id: 'chat',
                    label: 'Отправить код в чат другу',
                    ok: false,
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={[
                      'onboarding__choice',
                      quizChoice === opt.id ? 'is-selected' : '',
                      quizChoice === opt.id && quizOk === true ? 'is-ok' : '',
                      quizChoice === opt.id && quizOk === false ? 'is-bad' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      setQuizChoice(opt.id)
                      setQuizOk(opt.ok)
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {quizOk === false ? (
                <p className="onboarding__error" role="status">
                  Почти! Код — секрет. Штрафа не будет: выбери безопасный вариант
                </p>
              ) : null}
              {quizOk === true ? (
                <p className="onboarding__ok" role="status">
                  Верно! Так и надо поступать
                </p>
              ) : null}
            </>
          ) : null}

          {step === 5 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Оплата улыбкой
              </h1>
              <p className="onboarding__text">
                На «Главной» и «Карте» можно попробовать оплату улыбкой
                Это учебный сценарий: без реальных карт, лица и банка
              </p>
              <p className="onboarding__text">
                Все операции проходят через PaymentService
              </p>
            </>
          ) : null}

          {step === 6 ? (
            <>
              <h1 id={titleId} className="onboarding__title">
                Готово, {name.trim() || 'друг'}!
              </h1>
              <img
                className="onboarding__mascot onboarding__mascot--sm"
                src={MIG_HERO_SRC}
                alt=""
                draggable={false}
              />
              <p className="onboarding__text">
                Внизу — пять разделов: Главная, Карта, Питомец, Награды, Профиль
                Обучение можно снова открыть в настройках профиля
              </p>
            </>
          ) : null}
        </div>

        <footer className="onboarding__footer">
          {step > 0 ? (
            <button
              type="button"
              className="ui-btn ui-btn--secondary"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Назад
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="ui-btn"
            disabled={!canNext}
            onClick={goNext}
          >
            {step >= STEPS - 1 ? 'В приложение' : 'Далее'}
          </button>
        </footer>
      </div>
    </div>
  )
}
