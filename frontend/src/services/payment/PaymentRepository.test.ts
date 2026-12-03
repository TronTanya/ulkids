import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  PAYMENT_STORAGE_KEY,
  createLocalPaymentRepository,
  createMemoryPaymentRepository,
} from './PaymentRepository'
import type { PaymentTransaction } from './types'

const sample = (id: string, createdAt: string): PaymentTransaction => ({
  transactionId: id,
  terminalId: 'term-1',
  locationId: 'loc-1',
  placeTitle: 'Demo',
  title: 'Обед',
  icon: '🍱',
  amountKopecks: 1000,
  currency: 'RUB',
  createdAt,
  updatedAt: createdAt,
  status: 'CREATED',
  demo: true,
  source: 'home',
  amountConfirmed: false,
  rewardApplied: false,
  reward: null,
  failureReason: null,
})

const memory = new Map<string, string>()

beforeEach(() => {
  memory.clear()
})

afterEach(() => {
  memory.clear()
})

describe('createLocalPaymentRepository', () => {
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value)
    },
    removeItem: (key: string) => {
      memory.delete(key)
    },
  }

  it('upserts, lists newest first, and gets by id', () => {
    const repo = createLocalPaymentRepository(storage)
    repo.upsert(sample('a', '2026-01-01T10:00:00.000Z'))
    repo.upsert(sample('b', '2026-01-02T10:00:00.000Z'))
    expect(repo.list().map((t) => t.transactionId)).toEqual(['b', 'a'])
    expect(repo.get('a')?.amountKopecks).toBe(1000)
    repo.upsert({ ...sample('a', '2026-01-01T10:00:00.000Z'), amountKopecks: 2000 })
    expect(repo.get('a')?.amountKopecks).toBe(2000)
  })

  it('ignores corrupt storage and non-demo rows', () => {
    memory.set(PAYMENT_STORAGE_KEY, '{not-json')
    const repo = createLocalPaymentRepository(storage)
    expect(repo.list()).toEqual([])

    memory.set(
      PAYMENT_STORAGE_KEY,
      JSON.stringify([
        { transactionId: 'x' },
        { ...sample('ok', '2026-01-01T00:00:00.000Z'), demo: false },
        sample('good', '2026-01-01T00:00:00.000Z'),
      ]),
    )
    expect(repo.list().map((t) => t.transactionId)).toEqual(['good'])
  })

  it('replaceAll and clear work', () => {
    const repo = createLocalPaymentRepository(storage)
    repo.replaceAll([sample('z', '2026-02-01T00:00:00.000Z')])
    expect(repo.list()).toHaveLength(1)
    repo.clear()
    expect(repo.list()).toEqual([])
    expect(memory.has(PAYMENT_STORAGE_KEY)).toBe(false)
  })
})

describe('createMemoryPaymentRepository', () => {
  it('supports replaceAll and clear', () => {
    const repo = createMemoryPaymentRepository([
      sample('m1', '2026-01-01T00:00:00.000Z'),
    ])
    expect(repo.get('m1')).not.toBeNull()
    repo.replaceAll([sample('m2', '2026-03-01T00:00:00.000Z')])
    expect(repo.get('m1')).toBeNull()
    expect(repo.list()).toHaveLength(1)
    repo.clear()
    expect(repo.list()).toEqual([])
  })
})
