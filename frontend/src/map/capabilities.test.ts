import { describe, expect, it } from 'vitest'
import { assessMapCapabilities, mapErrorMessage } from './capabilities'

describe('map capabilities', () => {
  it('prefers list when offline', () => {
    const report = assessMapCapabilities({
      online: false,
      hasWebGl: true,
      mapKey: 'key',
    })
    expect(report.preferred).toBe('list')
    expect(report.blockers).toContain('offline')
    expect(report.messages.offline).toMatch(/сети/i)
  })

  it('falls back to OSM when key is missing but online + WebGL', () => {
    const report = assessMapCapabilities({
      online: true,
      hasWebGl: true,
      mapKey: '',
    })
    expect(report.preferred).toBe('osm')
    expect(report.blockers).toContain('missing_key')
  })

  it('blocks MapGL without WebGL', () => {
    const report = assessMapCapabilities({
      online: true,
      hasWebGl: false,
      mapKey: 'key',
    })
    expect(report.preferred).toBe('list')
    expect(report.blockers).toContain('no_webgl')
  })

  it('uses MapGL when key, WebGL and network are ok', () => {
    const report = assessMapCapabilities({
      online: true,
      hasWebGl: true,
      mapKey: 'demo-key',
    })
    expect(report.preferred).toBe('mapgl')
    expect(report.blockers).toHaveLength(0)
  })

  it('exposes human messages for error kinds', () => {
    expect(mapErrorMessage('missing_key')).toMatch(/VITE_2GIS_MAP_KEY/)
    expect(mapErrorMessage('no_webgl')).toMatch(/WebGL/)
  })
})
