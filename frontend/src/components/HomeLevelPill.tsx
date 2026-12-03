type HomeLevelPillProps = {
  level: number
  xp: number
  xpMax: number
  onClick?: () => void
}

export function HomeLevelPill({
  level,
  xp,
  xpMax,
  onClick,
}: HomeLevelPillProps) {
  const percent = xpMax > 0 ? Math.round((xp / xpMax) * 100) : 0
  const label = `Уровень ${level}, ${xp} из ${xpMax} XP`

  const inner = (
    <>
      <span className="home-level-pill__label">Ур. {level}</span>
      <div
        className="home-level-pill__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={xpMax}
        aria-valuenow={xp}
        aria-label="Прогресс опыта"
      >
        <span
          className="home-level-pill__fill"
          style={{ width: `${percent}%` }}
        />
      </div>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        className="home-level-pill home-level-pill--btn"
        aria-label={`${label}. Открыть статистику`}
        onClick={onClick}
      >
        {inner}
      </button>
    )
  }

  return (
    <div className="home-level-pill" aria-label={label}>
      {inner}
    </div>
  )
}
