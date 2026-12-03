import type { PartnerOrganization, PartnerQuery } from './types'

/**
 * Future production partner / organization API.
 *
 * Visit confirmation in production must be server-side (one-shot check-in),
 * without continuous child location tracking or movement history storage.
 *
 * Do not invent bank endpoints here — leave network calls unimplemented
 * until an official partner API is provided.
 */
export interface PartnerService {
  readonly id: string
  /** True when responses are local/demo catalog only. */
  readonly isDemo: boolean

  listOrganizations(query?: PartnerQuery): Promise<PartnerOrganization[]>
  getOrganization(id: string): Promise<PartnerOrganization | null>

  /**
   * Reserved for production visit attestation.
   * Current builds must not pretend this talks to a real verifier.
   */
  requestVisitAttestation?(input: {
    organizationId: string
    /** Coarse proximity proof from a single user-approved fix — not a trail. */
    proximity?: { longitude: number; latitude: number; accuracyM: number }
  }): Promise<
    | { ok: true; attestationId: string; demo: false }
    | { ok: false; reason: string; demo?: boolean }
  >
}

/**
 * Factory contract for a future remote partner adapter.
 * `baseUrl` / secrets stay unset until a real API exists.
 */
export type FutureRemotePartnerServiceFactory = (config: {
  baseUrl?: never
  apiKey?: never
}) => PartnerService
