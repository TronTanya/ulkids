import type { MapPlace } from '../map/types'
import { LocalPartnerService } from '../services/partner/LocalPartnerService'
import type { PartnerService } from '../services/partner/PartnerService'
import { placeToOrganization, type PartnerQuery } from '../services/partner/types'
import { ApiError, apiRequest } from './client'

/**
 * Partner service backed by the Ulybka API: server-side catalog and
 * one-shot visit confirmation. Falls back to the bundled catalog offline.
 */
export class RemotePartnerService implements PartnerService {
  readonly id = 'ulybka-api'
  readonly isDemo = false
  private readonly local = new LocalPartnerService()

  async listOrganizations(query: PartnerQuery = {}) {
    try {
      const params = new URLSearchParams()
      if (query.category && query.category !== 'all') params.set('category', query.category)
      if (query.search) params.set('search', query.search)
      const res = await apiRequest<{ places: MapPlace[] }>(`/v1/places?${params}`)
      return res.places.map(placeToOrganization)
    } catch {
      return this.local.listOrganizations(query)
    }
  }

  async getOrganization(id: string) {
    try {
      return placeToOrganization(await apiRequest<MapPlace>(`/v1/places/${encodeURIComponent(id)}`))
    } catch {
      return this.local.getOrganization(id)
    }
  }

  async requestVisitAttestation(input: {
    organizationId: string
    proximity?: { longitude: number; latitude: number; accuracyM: number }
  }): Promise<{ ok: true; attestationId: string; demo: false } | { ok: false; reason: string; demo?: boolean }> {
    if (!input.proximity) {
      return { ok: false, reason: 'Включи «Я здесь», чтобы отметиться', demo: false }
    }
    try {
      const res = await apiRequest<{ ok: true; attestationId: string }>('/v1/visits', {
        method: 'POST',
        auth: true,
        body: { placeId: input.organizationId, ...input.proximity },
      })
      return { ok: true, attestationId: res.attestationId, demo: false }
    } catch (error) {
      if (error instanceof ApiError) {
        const reason = (error.body as { reason?: string } | null)?.reason
        return { ok: false, reason: reason ?? 'Не получилось отметиться', demo: false }
      }
      return { ok: false, reason: 'Нет связи с сервером — попробуй позже', demo: false }
    }
  }
}
