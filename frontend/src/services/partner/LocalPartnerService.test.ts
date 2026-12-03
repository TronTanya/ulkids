import { describe, expect, it } from 'vitest'
import { LocalPartnerService } from './LocalPartnerService'

describe('LocalPartnerService', () => {
  it('lists catalog orgs and marks itself as demo', async () => {
    const svc = new LocalPartnerService()
    expect(svc.isDemo).toBe(true)
    const all = await svc.listOrganizations()
    expect(all.length).toBeGreaterThan(0)
    const demo = await svc.listOrganizations({ provenance: 'demo' })
    expect(demo.every((o) => o.provenance === 'demo')).toBe(true)
  })

  it('refuses production visit attestation in demo build', async () => {
    const svc = new LocalPartnerService()
    const result = await svc.requestVisitAttestation!({
      organizationId: 'place-museum-1',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.demo).toBe(true)
    expect(result.reason).toMatch(/демонстрац/i)
  })
})
