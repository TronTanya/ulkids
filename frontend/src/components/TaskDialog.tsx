import { loadDaily } from '../education/loadDaily'
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { DIFFICULTY_LABELS, getScenarioNode } from '../education'
import type { ScenarioLesson, ScenarioNode } from '../education/types'
import {
  countDailyCorrect,
  countDailyDone,
  dailyBonusNet,
  getDailyQuestions,
  isDailyQuestionDone,
  isTaskCompleted,
  shuffledOptions,
  todayKey,
  type DailyQuestion,
} from '../game/task'
import type { GameState } from '../game/types'
import { Modal } from './Modal'
import { EDUCATION_REWARDS } from '../education/rewards'
import migThink from '../assets/Mig-mascot/Originals/think.png'
import migLaugh from '../assets/Mig-mascot/Originals/laugh.png'
import migSad from '../assets/Mig-mascot/Originals/sad.png'

type SubmitResult = {
  ok: boolean
  message: string
  canRetry?: boolean
}

type TaskDialogProps = {
  open: boolean
  state: GameState
  onClose: () => void
  onSubmit: (questionId: string, optionId: string) => SubmitResult
  onSubmitScenario: (lessonId: string, endingNodeId: string) => SubmitResult
  returnFocusRef?: RefObject<HTMLElement | null>
}

type Phase = 'quiz' | 'scenario' | 'result'

export function TaskDialog(props: TaskDialogProps) {
  const [day, setDay] = useState(todayKey())
  const [attempt, retry] = useState(0)
  const [status, setStatus] = useState('loading')
  useEffect(() => {
    if (!props.open) return
    setDay(todayKey())
    const timer = setInterval(() => setDay(todayKey()), 1000)
    return () => clearInterval(timer)
  }, [props.open])
  useEffect(() => {
    if (!props.open) return
    let active = true
    setStatus('loading')
    loadDaily().then(
      () => { if (active) setStatus('ready') },
      () => { if (active) setStatus('error') },
    )
    return () => { active = false }
  }, [props.open, day, attempt])

  if (getDailyQuestions().length === 3) return <QuizDialog key={todayKey()} {...props} />
  return (
    <Modal open={props.open} title="Три вопроса дня" placement="center"
      onClose={props.onClose} returnFocusRef={props.returnFocusRef}>
      <div className="task-dialog" role="status">
        {status === 'error' ? <>
          <p>Вопросы пока недоступны. Проверь интернет или попроси взрослого проверить подключение GigaChat.</p>
          <button type="button" onClick={() => retry(n => n + 1)}>Попробовать ещё раз</button>
        </> : <p>Готовим три вопроса о деньгах…</p>}
      </div>
    </Modal>
  )
}

function QuizDialog({
  open,
  state,
  onClose,
  onSubmit,
  onSubmitScenario,
  returnFocusRef,
}: TaskDialogProps) {
  const day = todayKey()
  const daily = useMemo(() => getDailyQuestions(), [day])
  const [feedback, setFeedback] = useState<string | null>(null)
  const [explanation, setExplanation] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('quiz')
  const [lastOk, setLastOk] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [scenarioNodeId, setScenarioNodeId] = useState<string | null>(null)

  const answeredCount = countDailyDone(state)
  const correctCount = countDailyCorrect(state)
  const bonusNet = dailyBonusNet(state)
  const doneToday = isTaskCompleted(state)
  const question: DailyQuestion = daily[index] ?? daily[0]
  const questionDone = question
    ? isDailyQuestionDone(state, question.id)
    : false
  const options = useMemo(
    () => (question ? shuffledOptions(question) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional daily shuffle
    [question?.id, open],
  )

  const scenarioLesson =
    question?.kind === 'scenario' ? (question.lesson as ScenarioLesson) : null
  const scenarioNode: ScenarioNode | null =
    scenarioLesson && scenarioNodeId
      ? (getScenarioNode(scenarioLesson, scenarioNodeId) ?? null)
      : null

  useEffect(() => {
    if (!open) return
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    setScenarioNodeId(null)
    if (isTaskCompleted(state)) {
      setPhase('result')
      setIndex(Math.max(0, daily.length - 1))
      return
    }
    const firstOpen = daily.findIndex((q) => !isDailyQuestionDone(state, q.id))
    const nextIndex = firstOpen >= 0 ? firstOpen : 0
    setIndex(nextIndex)
    const nextQ = daily[nextIndex]
    if (nextQ?.kind === 'scenario') {
      setPhase('scenario')
      setScenarioNodeId((nextQ.lesson as ScenarioLesson).startNodeId)
    } else {
      setPhase('quiz')
    }
    // Reset only when dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [open])

  const handleClose = () => {
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    setScenarioNodeId(null)
    setPhase('quiz')
    onClose()
  }

  const showResult = () => {
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    setScenarioNodeId(null)
    setPhase('result')
  }

  const goToStep = (step: number) => {
    const q = daily[step]
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    setIndex(step)
    if (q?.kind === 'scenario') {
      setPhase('scenario')
      setScenarioNodeId((q.lesson as ScenarioLesson).startNodeId)
    } else {
      setPhase('quiz')
      setScenarioNodeId(null)
    }
  }

  const goNext = () => {
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    if (index >= daily.length - 1 || isTaskCompleted(state)) {
      showResult()
      return
    }
    goToStep(index + 1)
  }

  const retryCurrent = () => {
    setFeedback(null)
    setExplanation(null)
    setSelected(null)
    setLastOk(false)
    setAnswered(false)
    if (question?.kind === 'scenario' && scenarioLesson) {
      setPhase('scenario')
      setScenarioNodeId(scenarioLesson.startNodeId)
      return
    }
    setPhase('quiz')
  }

  const title =
    phase === 'result'
      ? 'Результат'
      : phase === 'scenario'
        ? 'Сценарий дня'
        : 'Ежедневные задания'

  return (
    <Modal
      open={open}
      title={title}
      onClose={handleClose}
      returnFocusRef={returnFocusRef}
      placement="center"
    >
      <div className="task-dialog">
        <div className="task-steps" role="tablist" aria-label="Этапы заданий">
          {daily.map((q, i) => {
            const done = isDailyQuestionDone(state, q.id)
            const current = phase !== 'result' && i === index
            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={current}
                aria-label={`Задание ${i + 1}${done ? ', пройдено' : ''}`}
                className={[
                  'task-steps__coin',
                  current ? 'is-current' : '',
                  done ? 'is-done' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => goToStep(i)}
              >
                <span className="sr-only">{i + 1}</span>
              </button>
            )
          })}
        </div>

        {phase === 'result' ? (
          <div className="task-result">
            <div className="task-result__art" aria-hidden="true">
              <img src={migLaugh} alt="" draggable={false} />
            </div>
            <div className="task-result__bars" aria-hidden="true">
              {daily.map((q) => (
                <span
                  key={q.id}
                  className={isDailyQuestionDone(state, q.id) ? 'is-done' : ''}
                />
              ))}
            </div>
            <p className="task-result__score">
              {answeredCount > 0
                ? `${correctCount} из ${daily.length} верно сегодня`
                : 'Пока нет ответов за сегодня'}
            </p>
            <p className="task-result__message">
              {doneToday
                ? 'На сегодня всё. Завтра будут новые задания'
                : 'Можно вернуться и дорешать вопросы'}
            </p>
            {bonusNet > 0 ? (
              <p className="task-result__prize">
                <span aria-hidden="true">⚡</span> Награда:{' '}
                <strong>+{bonusNet} бонусов</strong>
              </p>
            ) : null}
            <div className="task-result__actions">
              {!doneToday ? (
                <button
                  type="button"
                  className="dialog-btn dialog-btn--primary"
                  onClick={() => {
                    const firstOpen = daily.findIndex(
                      (q) => !isDailyQuestionDone(state, q.id),
                    )
                    goToStep(firstOpen >= 0 ? firstOpen : 0)
                  }}
                >
                  К вопросам
                </button>
              ) : null}
              <button
                type="button"
                className={doneToday ? 'dialog-btn dialog-btn--primary' : 'dialog-btn'}
                onClick={handleClose}
              >
                Закрыть
              </button>
            </div>
          </div>
        ) : phase === 'scenario' && scenarioLesson && scenarioNode ? (
          <>
            <div className="task-dialog__progress">
              <span className="task-dialog__progress-pill">
                Сценарий {index + 1}/{daily.length}
              </span>
              <span className="task-dialog__progress-pill">
                {DIFFICULTY_LABELS[question.difficulty]}
              </span>
            </div>
            <p className="dialog-note">{question.title}</p>
            <div className="task-question-card">
              {scenarioNode.speaker ? (
                <p className="task-scenario-speaker">{scenarioNode.speaker}</p>
              ) : null}
              <p className="dialog-lead">{scenarioNode.text}</p>
            </div>

            {scenarioNode.ending ? (
              <>
                {feedback || explanation ? (
                  <p
                    className={[
                      'dialog-feedback',
                      lastOk ? 'is-ok' : 'is-bad',
                    ].join(' ')}
                    role="status"
                  >
                    {feedback}
                    {explanation ? ` ${explanation}` : ''}
                  </p>
                ) : null}
                <div className="task-dialog__nav">
                  {lastOk || questionDone ? (
                    <button
                      type="button"
                      className="dialog-btn dialog-btn--primary"
                      onClick={goNext}
                    >
                      {index >= daily.length - 1 || doneToday
                        ? 'К результату'
                        : 'Далее'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="dialog-btn dialog-btn--primary"
                      onClick={retryCurrent}
                    >
                      Попробовать снова
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div
                className="dialog-options"
                role="group"
                aria-label="Варианты действия"
              >
                {(scenarioNode.choices ?? []).map((choice, optionIndex) => {
                  const letter = String.fromCharCode(65 + optionIndex)
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      className="dialog-option task-choice"
                      disabled={questionDone}
                      onClick={() => {
                        if (questionDone) return
                        const next = getScenarioNode(
                          scenarioLesson,
                          choice.nextId,
                        )
                        if (!next) return
                        if (next.ending) {
                          const result = onSubmitScenario(
                            scenarioLesson.id,
                            next.id,
                          )
                          setScenarioNodeId(next.id)
                          setFeedback(result.message)
                          setExplanation(
                            next.explanation ??
                              (result.ok
                                ? scenarioLesson.correctExplanation
                                : scenarioLesson.wrongExplanation),
                          )
                          setLastOk(result.ok)
                          setAnswered(true)
                          return
                        }
                        setScenarioNodeId(next.id)
                      }}
                    >
                      <span className="task-choice__letter" aria-hidden="true">
                        {letter}
                      </span>
                      <span className="task-choice__text">{choice.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        ) : question ? (
          <>
            <div className="task-head">
              <img
                className="task-head__mig"
                src={answered ? (lastOk ? migLaugh : migSad) : migThink}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
              <div className="task-head__copy">
                <p className="task-head__meta">
                  Вопрос {index + 1} из {daily.length} • +
                  {EDUCATION_REWARDS[question.difficulty].bonuses} бонусов
                </p>
                <p className="task-head__question">{question.question}</p>
              </div>
            </div>

            {questionDone && !answered ? (
              <p className="dialog-note">Это задание уже засчитано сегодня.</p>
            ) : null}

            <div
              className="dialog-options"
              role="group"
              aria-label="Варианты ответа"
            >
              {options.map((option, optionIndex) => {
                const letter = String.fromCharCode(65 + optionIndex)
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={[
                      'dialog-option',
                      'task-choice',
                      selected === option.id ? 'is-selected' : '',
                      selected === option.id && lastOk ? 'is-correct' : '',
                      selected === option.id && answered && !lastOk
                        ? 'is-wrong'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    disabled={questionDone || (answered && lastOk)}
                    onClick={() => {
                      if (questionDone || (answered && lastOk)) return
                      setSelected(option.id)
                      const result = onSubmit(question.id, option.id)
                      setFeedback(result.message)
                      setExplanation(
                        result.ok
                          ? question.lesson.kind === 'quiz'
                            ? question.lesson.correctExplanation
                            : null
                          : question.hint,
                      )
                      setLastOk(result.ok)
                      setAnswered(true)
                    }}
                  >
                    <span className="task-choice__letter" aria-hidden="true">
                      {letter}
                    </span>
                    <span className="task-choice__text">{option.label}</span>
                  </button>
                )
              })}
            </div>

            {feedback && answered ? (
              <div
                className={`task-verdict ${lastOk ? 'is-ok' : 'is-bad'}`}
                role="status"
              >
                <strong className="task-verdict__title">
                  {lastOk ? 'Верно!' : 'Не получилось, попробуем ещё раз?'}
                </strong>
                <span className="task-verdict__text">
                  {lastOk ? feedback : (explanation ?? feedback)}
                </span>
              </div>
            ) : null}
            <div className="task-dialog__nav">
              {answered && !lastOk ? (
                <button
                  type="button"
                  className="dialog-btn dialog-btn--primary"
                  onClick={retryCurrent}
                >
                  Попробовать ещё раз
                </button>
              ) : null}
              {(answered && lastOk) || questionDone ? (
                <button
                  type="button"
                  className="dialog-btn dialog-btn--primary"
                  onClick={goNext}
                >
                  {index >= daily.length - 1 ||
                  countDailyDone(state) >= daily.length
                    ? 'К результату'
                    : 'Дальше'}
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        <p className="task-edu-disclaimer">
          Учебный контент. Не запрашиваем реальные коды, пароли и данные карт.
        </p>
      </div>
    </Modal>
  )
}
