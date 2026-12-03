import type { RefObject } from 'react'
import { LevelBadge } from './LevelBadge'
import { ResourceChip } from './ResourceChip'
import { ShopButton } from './ShopButton'

type ResourceBarProps = {
  level?: number
  xpProgress?: number
  bonuses?: number
  onLevelClick?: () => void
  /** Plus on bonuses → tasks. */
  onBonusesPlus?: () => void
  onShop?: () => void
  bonusesPlusRef?: RefObject<HTMLButtonElement | null>
  shopRef?: RefObject<HTMLButtonElement | null>
}

export function ResourceBar({
  level = 3,
  xpProgress = 0.4,
  bonuses = 80,
  onLevelClick,
  onBonusesPlus,
  onShop,
  bonusesPlusRef,
  shopRef,
}: ResourceBarProps) {
  return (
    <div className="resource-bar">
      <LevelBadge
        level={level}
        progress={xpProgress}
        onClick={onLevelClick}
      />
      <div className="resource-bar__chips">
        <ResourceChip
          value={bonuses}
          onPlus={onBonusesPlus}
          plusRef={bonusesPlusRef}
        />
      </div>
      <ShopButton buttonRef={shopRef} onClick={onShop} />
    </div>
  )
}
