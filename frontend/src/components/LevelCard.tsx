import { BRAND_ICONS } from '../ui/brandIcons'

type LevelCardProps = {
  level: number
  xp: number
  xpMax: number
  hint?: string
}

/** Brandbook «level_progress» card: crown, «Уровень N», bar, xp counter. */
export function LevelCard({ level, xp, xpMax, hint }: LevelCardProps) {
  const percent = xpMax > 0 ? Math.max(0, Math.min(100, Math.round((xp / xpMax) * 100))) : 0
  return (
    <section className="level-card" aria-label={`Уровень ${level}, ${xp} из ${xpMax} XP`}>
      <img className="level-card__icon" src={BRAND_ICONS.crown} alt="" aria-hidden="true" draggable={false} />
      <div className="level-card__body">
        <div className="level-card__top">
          <strong>Уровень {level}</strong>
          <span>
            {xp} / {xpMax}
          </span>
        </div>
        <div
          className="level-card__bar"
          role="progressbar"
          aria-label="Опыт"
          aria-valuemin={0}
          aria-valuemax={xpMax}
          aria-valuenow={xp}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        {hint ? <p className="level-card__hint">{hint}</p> : null}
      </div>
    </section>
  )
}
