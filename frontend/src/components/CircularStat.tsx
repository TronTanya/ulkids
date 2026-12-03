type CircularStatProps = {
  label: string
  value: number
  iconSrc: string
  tone?: 'green' | 'yellow' | 'pink'
}

const TONES = {
  pink: { stroke: '#ff8f9c', track: '#ffd9de' },
  yellow: { stroke: '#ffcf2e', track: '#fff0b8' },
  green: { stroke: '#22b85f', track: '#c9efd6' },
} as const

/** Segmented ring with an icon and the value inside, label underneath. */
export function CircularStat({
  label,
  value,
  iconSrc,
  tone = 'green',
}: CircularStatProps) {
  const size = 58
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const progress = clamped / 100
  const low = clamped <= 25
  const colors = TONES[tone]
  const seg = circumference / 6

  return (
    <div
      className={[
        'circular-stat',
        `circular-stat--${tone}`,
        low ? 'is-low' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={`${label}: ${clamped}`}
      title={`${label}: ${clamped}`}
    >
      <div className="circular-stat__dial">
        <svg
          className="circular-stat__ring"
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
            stroke={colors.track}
            strokeWidth={stroke}
            strokeDasharray={`${seg - 6} 6`}
            transform={`rotate(-75 ${size / 2} ${size / 2})`}
          />
          <circle
            className="circular-stat__progress"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colors.stroke}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * progress} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span className="circular-stat__inner">
          <img
            className="circular-stat__glyph"
            src={iconSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
          />
          <span className="circular-stat__value">{clamped}</span>
        </span>
      </div>
      <span className="circular-stat__label">{label}</span>
    </div>
  )
}
