import type { ReactNode, RefObject } from 'react'
import logoMark from '../assets/brand/logo-mark.png'
import { migOutfitFront } from '../game/migMascot'
import { NotificationBell } from '../notifications/NotificationUi'

type AppHeaderProps = {
  onProfileClick?: () => void
  avatarRef?: RefObject<HTMLButtonElement | null>
  center?: ReactNode
}

export function AppHeader({
  onProfileClick,
  avatarRef,
  center,
}: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="app-header__brand" aria-label="Улыбка Kids">
        <img
          className="app-header__logo"
          src={logoMark}
          alt=""
          aria-hidden="true"
          width={40}
          height={33}
          draggable={false}
        />
        <div className="app-header__copy">
          <h1 className="app-header__title">Улыбка</h1>
          <span className="app-header__kids" aria-hidden="true">
            Kids
          </span>
        </div>
      </div>
      {center ? <div className="app-header__center">{center}</div> : null}
      <NotificationBell />
      <button
        ref={avatarRef}
        type="button"
        className="app-header__avatar"
        aria-label="Профиль"
        onClick={onProfileClick}
      >
        <img
          className="app-header__avatar-img"
          src={migOutfitFront('hoodie')}
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      </button>
    </header>
  )
}
