import type { RefObject } from 'react'
import { ICONS } from '../ui/icons'

type ShopButtonProps = {
  onClick?: () => void
  buttonRef?: RefObject<HTMLButtonElement | null>
}

export function ShopButton({ onClick, buttonRef }: ShopButtonProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="shop-button"
      aria-label="Магазин"
      onClick={onClick}
    >
      <img
        className="shop-button__icon"
        src={ICONS.shop}
        alt=""
        draggable={false}
        aria-hidden="true"
      />
    </button>
  )
}
