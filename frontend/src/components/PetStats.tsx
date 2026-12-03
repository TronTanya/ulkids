import { ICONS } from '../ui/icons'
import { CircularStat } from './CircularStat'

type PetStatsProps = {
  hunger?: number
  energy?: number
  mood?: number
}

export function PetStats({
  hunger = 75,
  energy = 55,
  mood = 65,
}: PetStatsProps) {
  return (
    <aside className="pet-stats pet-stats--row" aria-label="Показатели питомца">
      <CircularStat
        label="Сытость"
        value={hunger}
        iconSrc={ICONS.hunger}
        tone="pink"
      />
      <CircularStat
        label="Энергия"
        value={energy}
        iconSrc={ICONS.energy}
        tone="yellow"
      />
      <CircularStat
        label="Настроение"
        value={mood}
        iconSrc={ICONS.mood}
        tone="green"
      />
    </aside>
  )
}
