import { describe, expect, it } from 'vitest'
import { baseState } from '../game/__tests__/helpers'
import {
  DEFAULT_CATEGORY_PREFS,
  buildNotifications,
  notificationTimeLabel,
} from './feed'

const NOW = 1_700_000_000_000

describe('buildNotifications', () => {
  it('always has the welcome message', () => {
    const items = buildNotifications(baseState(), DEFAULT_CATEGORY_PREFS, NOW)
    expect(items.at(-1)?.id).toBe('welcome')
  })

  it('warns when the pet is hungry and puts it first', () => {
    const items = buildNotifications(
      baseState({ sleepEndsAt: null }, { hunger: 10 }),
      DEFAULT_CATEGORY_PREFS,
      NOW,
    )
    expect(items[0]).toMatchObject({ kind: 'pet', title: 'Сберкот проголодался', action: 'pet' })
  })

  it('stays quiet about needs while the pet sleeps', () => {
    const items = buildNotifications(
      baseState({ sleepEndsAt: NOW + 60_000 }, { hunger: 10, energy: 5 }),
      DEFAULT_CATEGORY_PREFS,
      NOW,
    )
    expect(items.some((i) => i.kind === 'pet')).toBe(false)
  })

  it('lists payments and respects category prefs', () => {
    const state = baseState({
      purchaseHistory: [
        {
          id: 'p1',
          title: 'Обед',
          icon: '🍱',
          at: new Date(NOW - 5 * 60_000).toISOString(),
          dateLabel: '',
          timeLabel: '',
          method: 'улыбкой',
          rewardLabel: '+10 ⚡',
          amountKopecks: 35_000,
          placeTitle: 'Школьная столовая',
        },
      ],
    })
    const on = buildNotifications(state, DEFAULT_CATEGORY_PREFS, NOW)
    expect(on.find((i) => i.id === 'pay-p1')?.body).toContain('Школьная столовая')
    const off = buildNotifications(
      state,
      { ...DEFAULT_CATEGORY_PREFS, payments: false },
      NOW,
    )
    expect(off.some((i) => i.kind === 'payment')).toBe(false)
  })

  it('announces a level above the first', () => {
    const items = buildNotifications(baseState({ level: 3 }), DEFAULT_CATEGORY_PREFS, NOW)
    expect(items.some((i) => i.id === 'level-3')).toBe(true)
  })
})

describe('notificationTimeLabel', () => {
  it('formats recent times', () => {
    expect(notificationTimeLabel(NOW - 10_000, NOW)).toBe('Только что')
    expect(notificationTimeLabel(NOW - 5 * 60_000, NOW)).toBe('5 мин назад')
  })
})
