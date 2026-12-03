import type { PaymentTransaction } from '../services/payment/types'
import { apiRequest, isApiEnabled } from './client'

/**
 * Mirrors local payment transactions to the server journal.
 * Fire-and-forget with a small retry queue: the game never waits for it.
 */
const QUEUE_KEY = 'ulybka.api.paymentQueue.v1'

const STATUS: Record<PaymentTransaction['status'], string> = {
  CREATED: 'pending',
  PENDING: 'pending',
  APPROVED: 'approved',
  DECLINED: 'declined',
  CANCELED: 'canceled',
  FAILED: 'failed',
}

type JournalEntry = {
  id: string
  placeId: string | null
  offerId: string | null
  amount: number
  currency: string
  status: string
  failureReason: string | null
  createdAt: number
}

export function toJournalEntry(tx: PaymentTransaction): JournalEntry {
  return {
    id: tx.transactionId,
    placeId: tx.source === 'map' ? tx.locationId : null,
    offerId: tx.source === 'home' ? tx.locationId : null,
    amount: tx.amountKopecks,
    currency: tx.currency,
    status: STATUS[tx.status] ?? 'pending',
    failureReason: tx.failureReason,
    createdAt: Date.parse(tx.createdAt) || Date.now(),
  }
}

function readQueue(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    return raw ? (JSON.parse(raw) as JournalEntry[]) : []
  } catch {
    return []
  }
}

function writeQueue(items: JournalEntry[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-200)))
  } catch {
    /* ignore */
  }
}

let flushing = false

export async function flushPaymentJournal(): Promise<void> {
  if (!isApiEnabled() || flushing) return
  flushing = true
  try {
    let queue = readQueue()
    while (queue.length > 0) {
      const [next] = queue
      try {
        await apiRequest('/v1/payments', { method: 'POST', body: next, auth: true })
      } catch (error) {
        // 4xx other than 401/429 → drop the entry; network/5xx → retry later.
        const status = (error as { status?: number }).status ?? 0
        if (!(status >= 400 && status < 500 && status !== 401 && status !== 429)) break
      }
      queue = readQueue().slice(1)
      writeQueue(queue)
    }
  } finally {
    flushing = false
  }
}

export function recordPayment(tx: PaymentTransaction) {
  if (!isApiEnabled()) return
  const entry = toJournalEntry(tx)
  const queue = readQueue().filter((e) => !(e.id === entry.id && e.status === entry.status))
  queue.push(entry)
  writeQueue(queue)
  void flushPaymentJournal()
}
