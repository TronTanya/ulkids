export type CareActionId =
  | 'feed'
  | 'wash'
  | 'play'
  | 'sleep'
  | 'clean'

type CareActionButtonProps = {
  id: CareActionId
  label: string
  iconSrc: string
  tone: 'green' | 'blue' | 'yellow' | 'purple' | 'violet'
  disabled?: boolean
  unavailable?: boolean
  highlighted?: boolean
  onClick?: () => void
}

export function CareActionButton({
  label,
  iconSrc,
  tone,
  disabled,
  unavailable,
  highlighted,
  onClick,
}: CareActionButtonProps) {
  return (
    <button
      type="button"
      className={[
        'care-action',
        `care-action--${tone}`,
        unavailable ? 'is-unavailable' : '',
        highlighted ? 'is-highlighted' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      aria-disabled={unavailable || disabled || undefined}
    >
      <span className="care-action__icon" aria-hidden="true">
        <img
          className="care-action__icon-img"
          src={iconSrc}
          alt=""
          draggable={false}
        />
      </span>
      <span className="care-action__label">{label}</span>
    </button>
  )
}
