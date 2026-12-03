import { ICONS } from '../ui/icons'
import {
  CareActionButton,
  type CareActionId,
} from './CareActionButton'

const ACTIONS: Array<{
  id: CareActionId
  label: string
  iconSrc: string
  tone: 'green' | 'blue' | 'yellow' | 'purple' | 'violet'
}> = [
  { id: 'feed', label: 'Покормить', iconSrc: ICONS.feed, tone: 'green' },
  { id: 'wash', label: 'Помыть', iconSrc: ICONS.wash, tone: 'blue' },
  { id: 'play', label: 'Поиграть', iconSrc: ICONS.play, tone: 'yellow' },
  { id: 'clean', label: 'Убрать', iconSrc: ICONS.clean, tone: 'violet' },
  {
    id: 'sleep',
    label: 'Уложить спать',
    iconSrc: ICONS.sleep,
    tone: 'purple',
  },
]

type CareActionsProps = {
  /** Action to draw attention to (e.g. «Покормить» when hunger is low). */
  highlightId?: CareActionId
  disabledIds?: CareActionId[]
  unavailableIds?: string[]
  onAction?: (id: CareActionId) => void
}

export function CareActions({
  highlightId,
  disabledIds = [],
  unavailableIds = [],
  onAction,
}: CareActionsProps) {
  return (
    <section className="care-actions" aria-label="Действия ухода">
      {ACTIONS.map((action) => (
        <CareActionButton
          key={action.id}
          {...action}
          highlighted={highlightId === action.id}
          disabled={disabledIds.includes(action.id)}
          unavailable={unavailableIds.includes(action.id)}
          onClick={() => onAction?.(action.id)}
        />
      ))}
    </section>
  )
}
