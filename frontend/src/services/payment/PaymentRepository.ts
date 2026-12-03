import type { PaymentTransaction } from './types'

export const PAYMENT_STORAGE_KEY = 'ulybka.payments.v1'

export type PaymentRepository = {
  list(): PaymentTransaction[]
  get(transactionId: string): PaymentTransaction | null
  upsert(tx: PaymentTransaction): void
  replaceAll(transactions: PaymentTransaction[]): void
  clear(): void
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readTx(raw: unknown): PaymentTransaction | null {
  if (!isObject(raw)) return null
  if (typeof raw.transactionId !== 'string') return null
  if (typeof raw.terminalId !== 'string') return null
  if (typeof raw.locationId !== 'string') return null
  if (typeof raw.amountKopecks !== 'number') return null
  if (typeof raw.createdAt !== 'string') return null
  if (typeof raw.status !== 'string') return null
  if (raw.demo !== true) return null
  return raw as PaymentTransaction
}

/** LocalStorage-backed ledger for demo payment transactions. */
type SaveListener = (tx: PaymentTransaction) => void
let saveListener: SaveListener | null = null

/** Bootstrap hook: mirror saved transactions (e.g. to the server journal). */
export function setPaymentSaveListener(listener: SaveListener | null) {
  saveListener = listener
}

export function createLocalPaymentRepository(
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage,
): PaymentRepository {
  const readAll = (): PaymentTransaction[] => {
    try {
      const raw = storage.getItem(PAYMENT_STORAGE_KEY)
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed
        .map(readTx)
        .filter((tx): tx is PaymentTransaction => tx !== null)
    } catch {
      return []
    }
  }

  const writeAll = (items: PaymentTransaction[]) => {
    try {
      storage.setItem(PAYMENT_STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Quota / private mode — keep caller in-memory via service cache if needed.
    }
  }

  return {
    list() {
      return readAll().sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )
    },
    get(transactionId) {
      return readAll().find((tx) => tx.transactionId === transactionId) ?? null
    },
    upsert(tx) {
      const all = readAll()
      const idx = all.findIndex((row) => row.transactionId === tx.transactionId)
      if (idx >= 0) all[idx] = tx
      else all.push(tx)
      writeAll(all)
      try {
        saveListener?.(tx)
      } catch {
        /* mirroring must never break a payment */
      }
    },
    replaceAll(transactions) {
      writeAll(transactions)
    },
    clear() {
      try {
        storage.removeItem(PAYMENT_STORAGE_KEY)
      } catch {
        /* ignore */
      }
    },
  }
}

/** In-memory repo for unit tests. */
export function createMemoryPaymentRepository(
  seed: PaymentTransaction[] = [],
): PaymentRepository {
  const map = new Map(seed.map((tx) => [tx.transactionId, tx]))
  return {
    list() {
      return [...map.values()].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      )
    },
    get(id) {
      return map.get(id) ?? null
    },
    upsert(tx) {
      map.set(tx.transactionId, tx)
    },
    replaceAll(transactions) {
      map.clear()
      for (const tx of transactions) map.set(tx.transactionId, tx)
    },
    clear() {
      map.clear()
    },
  }
}
