type LevelBadgeProps = {
  level?: number
  /** 0–1 progress toward the next level */
  progress?: number
  onClick?: () => void
}

/** Purple segmented ring with the level number in the middle. */
export function LevelBadge({
  level = 3,
  progress = 0.4,
  onClick,
}: LevelBadgeProps) {
  const size = 52
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, progress))
  const label = `Уровень ${level}, прогресс опыта ${Math.round(clamped * 100)}%`
  const segments = 8
  const seg = circumference / segments

  const ring = (
    <>
      <svg
        className="level-badge__ring"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="#fff"
          stroke="#e4dcf3"
          strokeWidth={stroke}
          strokeDasharray={`${seg - 3} 3`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--fx-violet)"
          strokeWidth={stroke}
          strokeDasharray={`${circumference * clamped} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="level-badge__core">
        <span className="level-badge__value">{level}</span>
      </span>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        className="level-badge level-badge--btn"
        aria-label={`${label}. Открыть статистику`}
        onClick={onClick}
      >
        {ring}
      </button>
    )
  }

  return (
    <div className="level-badge" aria-label={label}>
      {ring}
    </div>
  )
}
