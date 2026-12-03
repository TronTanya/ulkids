import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'

type ModalProps = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  /** Control that opened the dialog; focus returns here on close. */
  returnFocusRef?: RefObject<HTMLElement | null>
  /** Centered dialog (default) or bottom sheet. */
  placement?: 'bottom' | 'center'
}

export function Modal({
  open,
  title,
  onClose,
  children,
  returnFocusRef,
  placement = 'center',
}: ModalProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  // Callers often pass an inline onClose; keep it in a ref so a parent
  // re-render (game ticks) does not re-run the focus effect, which used to
  // yank focus back to the close button and scroll the list to the top.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return

    const previouslyFocused =
      returnFocusRef?.current ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null)

    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus()
    }, 0)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus?.()
    }
  }, [open, returnFocusRef])

  if (!open) return null

  // Render into <body>: screens animate with transform, which would otherwise
  // trap position:fixed inside the scrolling screen (dialog drifting/jumping).
  return createPortal(
    <div
      className={[
        'modal',
        placement === 'bottom' ? 'modal--bottom' : 'modal--center',
      ].join(' ')}
      role="presentation"
    >
      <button
        type="button"
        className="modal__backdrop"
        aria-label="Закрыть"
        onClick={onClose}
      />
      <div
        className="modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={panelRef}
      >
        <div className="modal__header">
          <h2 id={titleId} className="modal__title">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="modal__close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
