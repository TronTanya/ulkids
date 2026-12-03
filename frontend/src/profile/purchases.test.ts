import { describe, expect, it } from 'vitest'
import { baseState } from '../game/__tests__/helpers'
import {
  formatPurchaseWhen,
  formatRub,
  listAllPurchases,
  listRealPurchases,
  purchaseWhenLabel,
  sortedPurchases,
  withLiveWhen,
  type PurchaseRecord,
} from './purchases'

const NOW = Date.UTC(2026, 4, 1, 15, 0, 0)

describe('purchase helpers', () => {
  it('formats rubles from kopecks', () => {
    expect(formatRub(35_000)).toMatch(/350/)
    expect(formatRub(35_050)).toMatch(/350[,.]5/)
  })

  it('labels today and yesterday relative to now', () => {
    const today = formatPurchaseWhen(new Date(NOW).toISOString(), NOW)
    expect(today.dateLabel).toBe('Сегодня')

    const yesterday = formatPurchaseWhen(
      new Date(NOW - 86_400_000).toISOString(),
      NOW,
    )
    expect(yesterday.dateLabel).toBe('Вчера')
  })

  it('sorts newest first', () => {
    const items: PurchaseRecord[] = [
      {
        id: 'a',
        title: 'A',
        icon: '1',
        at: '2026-01-01T10:00:00.000Z',
        dateLabel: '',
        timeLabel: '',
        method: '',
        rewardLabel: '',
      },
      {
        id: 'b',
        title: 'B',
        icon: '2',
        at: '2026-05-01T10:00:00.000Z',
        dateLabel: '',
        timeLabel: '',
        method: '',
        rewardLabel: '',
      },
    ]
    expect(sortedPurchases(items).map((p) => p.id)).toEqual(['b', 'a'])
  })

  it('handles invalid dates and lists purchases from state', () => {
    expect(formatPurchaseWhen('not-a-date', NOW)).toEqual({
      dateLabel: '—',
      timeLabel: '',
    })
    expect(purchaseWhenLabel({ at: 'not-a-date' }, NOW)).toBe('—')

    const older = withLiveWhen(
      {
        id: 'old',
        title: 'Old',
        icon: '1',
        at: new Date(NOW - 3 * 86_400_000).toISOString(),
        dateLabel: '',
        timeLabel: '',
        method: 'demo',
        rewardLabel: '',
      },
      NOW,
    )
    expect(older.dateLabel).not.toBe('Сегодня')

    const state = baseState({
      purchaseHistory: [
        {
          id: 'p1',
          title: 'Обед',
          icon: '🍱',
          at: new Date(NOW).toISOString(),
          dateLabel: '',
          timeLabel: '',
          method: 'smile',
          rewardLabel: '+10',
        },
      ],
    })
    expect(listRealPurchases(state)).toHaveLength(1)
    expect(listAllPurchases(state)[0]?.id).toBe('p1')
  })
})
