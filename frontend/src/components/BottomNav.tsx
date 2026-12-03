import type { ReactNode } from 'react'

export type TabId = 'home' | 'map' | 'pet' | 'achievements' | 'profile'

type BottomNavProps = {
  active: TabId
  onChange: (tab: TabId) => void
}

/** Solid 24px glyphs following the brandbook nav set (gray → green when active). */
const GLYPHS: Record<TabId, ReactNode> = {
  home: (
    <path d="M10.6 3.5a2.2 2.2 0 0 1 2.8 0l6.6 5.6c.6.5 1 1.3 1 2.1V19a2 2 0 0 1-2 2h-3.5a1 1 0 0 1-1-1v-3.5a2.5 2.5 0 0 0-5 0V20a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2v-7.8c0-.8.4-1.6 1-2.1l6.6-5.6Z" />
  ),
  map: (
    <path
      fillRule="evenodd"
      d="M12 2.5a7.5 7.5 0 0 0-7.5 7.5c0 5.2 5.4 10.1 6.6 11.2.5.4 1.3.4 1.8 0 1.2-1.1 6.6-6 6.6-11.2A7.5 7.5 0 0 0 12 2.5Zm0 10.3a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z"
    />
  ),
  pet: (
    <>
      <ellipse cx="6" cy="9.5" rx="2.1" ry="2.6" />
      <ellipse cx="9.8" cy="5.6" rx="2.1" ry="2.7" />
      <ellipse cx="14.2" cy="5.6" rx="2.1" ry="2.7" />
      <ellipse cx="18" cy="9.5" rx="2.1" ry="2.6" />
      <path d="M12 11.2c-2.4 0-5.6 3.6-5.6 6.4 0 2 1.5 2.9 3.2 2.9 1 0 1.7-.5 2.4-.5s1.4.5 2.4.5c1.7 0 3.2-.9 3.2-2.9 0-2.8-3.2-6.4-5.6-6.4Z" />
    </>
  ),
  achievements: (
    <path d="M7 3h10a1 1 0 0 1 1 1v.5h2a1 1 0 0 1 1 1V7a4.5 4.5 0 0 1-4 4.5 6 6 0 0 1-4 3.3V17h2.5a1.5 1.5 0 0 1 1.5 1.5V20a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-1.5A1.5 1.5 0 0 1 8.5 17H11v-2.2a6 6 0 0 1-4-3.3A4.5 4.5 0 0 1 3 7V5.5a1 1 0 0 1 1-1h2V4a1 1 0 0 1 1-1Zm-1 3.5H5V7a2.5 2.5 0 0 0 1.4 2.3A6 6 0 0 1 6 8V6.5Zm12 0V8c0 .5 0 .9-.1 1.3A2.5 2.5 0 0 0 19 7v-.5h-1Z" />
  ),
  profile: (
    <>
      <circle cx="12" cy="7.5" r="4.5" />
      <path d="M3.5 20c0-4.4 3.8-7 8.5-7s8.5 2.6 8.5 7c0 .6-.4 1-1 1h-15c-.6 0-1-.4-1-1Z" />
    </>
  ),
}

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'home', label: 'Главная' },
  { id: 'map', label: 'Карта' },
  { id: 'pet', label: 'Питомец' },
  { id: 'achievements', label: 'Награды' },
  { id: 'profile', label: 'Профиль' },
]

export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      {TABS.map((tab) => {
        const selected = tab.id === active

        return (
          <button
            key={tab.id}
            type="button"
            className={['bottom-nav__item', tab.id === 'pet' ? 'bottom-nav__item--center' : '', selected ? 'is-active' : '']
              .filter(Boolean)
              .join(' ')}
            aria-label={tab.label}
            aria-current={selected ? 'page' : undefined}
            onClick={() => onChange(tab.id)}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                {GLYPHS[tab.id]}
              </svg>
            </span>
            <span className="bottom-nav__label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
