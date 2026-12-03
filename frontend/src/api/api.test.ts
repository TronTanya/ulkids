// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ensureDevice, isApiEnabled } from './client'
import { recordPayment, toJournalEntry } from './paymentJournal'
import { RemotePartnerService } from './RemotePartnerService'
import type { PaymentTransaction } from '../services/payment/types'

const tx: PaymentTransaction = {
  transactionId: 'map-term-1-1',
  terminalId: 'term-1',
  locationId: 'place-school-1',
  placeTitle: 'Школа',
  title: 'Обед',
  icon: 'x',
  amountKopecks: 35000,
  currency: 'RUB',
  createdAt: '2026-12-02T03:00:00.000Z',
  updatedAt: '2026-12-02T03:00:00.000Z',
  status: 'APPROVED',
  demo: true,
  source: 'map',
  amountConfirmed: true,
  rewardApplied: false,
  reward: null,
  failureReason: null,
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('backend client', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('is disabled without VITE_API_URL', () => {
    vi.stubEnv('VITE_API_URL', '')
    expect(isApiEnabled()).toBe(false)
  })

  it('maps local transactions to the server journal', () => {
    expect(toJournalEntry(tx)).toMatchObject({
      id: 'map-term-1-1',
      placeId: 'place-school-1',
      offerId: null,
      amount: 35000,
      status: 'approved',
    })
  })

  it('registers the device once and sends the journal entry', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api')
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/v1/devices')) return jsonResponse(200, { deviceId: 'd1', token: 'd1.sig' })
      if (url.endsWith('/v1/payments')) {
        expect((init?.headers as Record<string, string> | undefined)?.authorization).toBe('Bearer d1.sig')
        return jsonResponse(201, { stored: true })
      }
      return jsonResponse(404, {})
    })
    vi.stubGlobal('fetch', fetchMock)
    recordPayment(tx)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect((await ensureDevice()).deviceId).toBe('d1')
    expect(localStorage.getItem('ulybka.api.paymentQueue.v1')).toBe('[]')
  })

  it('shows the server reason when a visit is too far', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api')
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/v1/devices')
          ? jsonResponse(200, { deviceId: 'd1', token: 'd1.sig' })
          : jsonResponse(422, { ok: false, reason: 'Подойди ближе: до места ещё 900 м' }),
      ),
    )
    const res = await new RemotePartnerService().requestVisitAttestation({
      organizationId: 'place-museum-1',
      proximity: { longitude: 129.7, latitude: 62.0, accuracyM: 10 },
    })
    expect(res).toEqual({ ok: false, reason: 'Подойди ближе: до места ещё 900 м', demo: false })
  })

  it('falls back to the bundled catalog when offline', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api')
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('offline')
    }))
    const list = await new RemotePartnerService().listOrganizations({ category: 'school' })
    expect(list.length).toBeGreaterThan(0)
  })
})
