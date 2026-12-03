type ProgressMeterProps = {
  value: number
  max?: number
  label: string
  /** Accessible name for the meter. */
  ariaLabel?: string
}

export function ProgressMeter({
  value,
  max = 1,
  label,
  ariaLabel,
}: ProgressMeterProps) {
  const safeMax = Math.max(1, max)
  const ratio = Math.min(1, Math.max(0, value / safeMax))
  const percent = Math.round(ratio * 100)

  return (
    <div className="ui-progress">
      <p className="ui-progress__label">{label}</p>
      <div
        className="ui-progress__track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={ariaLabel ?? label}
      >
        <div
          className="ui-progress__fill"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
