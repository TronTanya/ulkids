import { TERMINAL_CATALOG, getPlaceById } from '../../map/catalog'
import { queryPlaces } from '../../map/placeQuery'
import type { PartnerService } from './PartnerService'
import { placeToOrganization, type PartnerQuery } from './types'

/**
 * Catalog-backed partner service for the current demo build.
 * Explicitly demo — not a live Sber / partner network.
 */
export class LocalPartnerService implements PartnerService {
  readonly id = 'local-catalog'
  readonly isDemo = true

  async listOrganizations(
    query: PartnerQuery = {},
  ): Promise<ReturnType<typeof placeToOrganization>[]> {
    const places = queryPlaces(TERMINAL_CATALOG, {
      regionId: query.regionId,
      category: query.category,
      search: query.search,
      provenance: query.provenance,
    })
    return places.map(placeToOrganization)
  }

  async getOrganization(id: string) {
    const place = getPlaceById(id)
    return place ? placeToOrganization(place) : null
  }

  async requestVisitAttestation(_input: {
    organizationId: string
    proximity?: { longitude: number; latitude: number; accuracyM: number }
  }): Promise<{
    ok: false
    reason: string
    demo: true
  }> {
    return {
      ok: false,
      reason:
        'Серверное подтверждение визита ещё не подключено. Сейчас доступна только демонстрационная отметка.',
      demo: true,
    }
  }
}

let shared: PartnerService | null = null

export function getPartnerService(): PartnerService {
  if (!shared) shared = new LocalPartnerService()
  return shared
}

export function setPartnerServiceForTests(service: PartnerService | null) {
  shared = service
}

/** App bootstrap: install the server-backed service when the API is configured. */
export function setPartnerService(service: PartnerService) {
  shared = service
}
