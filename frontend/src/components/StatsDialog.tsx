import { Modal } from './Modal'
import type { GameState } from '../game/types'
import { xpLabel, xpProgress, xpToNextLevel } from '../game/xp'
import type { RefObject } from 'react'

type StatsDialogProps = {
  open: boolean
  state: GameState
  onClose: () => void
  returnFocusRef?: RefObject<HTMLElement | null>
}

type StatTone = 'purple' | 'green' | 'yellow' | 'pink' | 'blue'

type StatCard = {
  label: string
  value: string
  hint: string
  tone: StatTone
  icon: string
  meter?: number
}

export function StatsDialog({
  open,
  state,
  onClose,
  returnFocusRef,
}: StatsDialogProps) {
  const xpMax = xpToNextLevel(state.level)
  const progress = Math.round(xpProgress(state) * 100)

  const cards: StatCard[] = [
    {
      label: 'Уровень',
      icon: '🏆',
      value: String(state.level),
      hint: 'Растёт за уход: покормить, помыть, поиграть и другие действия.',
      tone: 'purple',
      meter: progress,
    },
    {
      label: 'Опыт',
      icon: 'XP',
      value: xpLabel(state),
      hint: `До следующего уровня нужно ${xpMax} XP.`,
      tone: 'blue',
      meter: progress,
    },
    {
      label: 'Бонусы',
      icon: '⚡',
      value: String(state.bonuses),
      hint: 'Начисляются за оплату улыбкой и задания.',
      tone: 'yellow',
    },
    {
      label: 'Энергия',
      icon: '⚡',
      value: String(state.pet.energy),
      hint: 'Падает со временем, растёт во сне и от оплаты улыбкой.',
      tone: 'yellow',
      meter: state.pet.energy,
    },
    {
      label: 'Сытость',
      icon: '❤️',
      value: String(state.pet.hunger),
      hint: 'Повышается, когда кормишь котёнка.',
      tone: 'pink',
      meter: state.pet.hunger,
    },
    {
      label: 'Настроение',
      icon: '🙂',
      value: String(state.pet.mood),
      hint: 'Растёт от игр, мытья и уборки.',
      tone: 'green',
      meter: state.pet.mood,
    },
    {
      label: 'Действий ухода',
      icon: '🐾',
      value: String(state.completedCareCount ?? 0),
      hint: 'Кормление, мытьё, игра и уборка.',
      tone: 'blue',
    },
  ]

  return (
    <Modal
      open={open}
      title="Статистика"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      placement="center"
    >
      <ul className="fx-stats">
        {cards.map((card) => (
          <li key={card.label} className="fx-stats__row">
            <span className="fx-stats__icon" aria-hidden="true">
              {card.icon}
            </span>
            <span className="fx-stats__body">
              <strong className="fx-stats__label">{card.label}</strong>
              <span className="fx-stats__hint">{card.hint}</span>
            </span>
            <span className="fx-stats__value">{card.value}</span>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
