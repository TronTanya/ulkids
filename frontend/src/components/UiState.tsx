import { BRAND_ICONS } from '../ui/brandIcons'

type UiStateKind = 'loading' | 'empty' | 'error' | 'success'

type UiStateProps = {
  kind: UiStateKind
  title: string
  text?: string
  actionLabel?: string
  onAction?: () => void
}


/** Brandbook state cards: 3D icon + title + text + green button. */
const ICONS: Record<UiStateKind, string> = {
  loading: BRAND_ICONS.clock,
  empty: BRAND_ICONS.bag,
  error: BRAND_ICONS.warning,
  success: BRAND_ICONS.check,
}

export function UiState({
  kind,
  title,
  text,
  actionLabel,
  onAction,
}: UiStateProps) {
  return (
    <div className={`ui-state ui-state--${kind}`} role="status">
      <img className="ui-state__icon" src={ICONS[kind]} alt="" aria-hidden="true" draggable={false} />
      <p className="ui-state__title">{title}</p>
      {text ? <p className="ui-state__text">{text}</p> : null}
      {actionLabel && onAction ? (
        <button type="button" className="ui-btn" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}
