import { describe, expect, it } from 'vitest'
import { TERMINAL_CATALOG } from './catalog'
import { queryPlaces, searchPlacesByName } from './placeQuery'

describe('placeQuery', () => {
  it('filters by category', () => {
    const schools = queryPlaces(TERMINAL_CATALOG, { category: 'school' })
    expect(schools.length).toBeGreaterThan(0)
    expect(schools.every((p) => p.category === 'school')).toBe(true)

    const cafes = queryPlaces(TERMINAL_CATALOG, { category: 'cafe' })
    expect(cafes.every((p) => p.category === 'cafe')).toBe(true)
  })

  it('searches by title', () => {
    const hits = searchPlacesByName(TERMINAL_CATALOG, 'школа')
    expect(hits.some((p) => p.placeId === 'place-school-1')).toBe(true)
  })

  it('separates demo and confirmed provenance', () => {
    const demo = queryPlaces(TERMINAL_CATALOG, { provenance: 'demo' })
    const confirmed = queryPlaces(TERMINAL_CATALOG, { provenance: 'confirmed' })
    expect(demo.length).toBeGreaterThan(0)
    expect(confirmed.length).toBeGreaterThan(0)
    expect(demo.every((p) => p.provenance === 'demo')).toBe(true)
    expect(confirmed.every((p) => p.provenance === 'confirmed')).toBe(true)
    expect(demo.some((p) => /сбер/i.test(p.title))).toBe(false)
  })

  it('includes yakutsk POIs when region is yakutia', () => {
    const yakutia = queryPlaces(TERMINAL_CATALOG, { regionId: 'yakutia' })
    const yakutsk = queryPlaces(TERMINAL_CATALOG, { regionId: 'yakutsk' })
    expect(yakutia.length).toBe(yakutsk.length)
  })

  it('combines search and category', () => {
    const hits = queryPlaces(TERMINAL_CATALOG, {
      category: 'shop',
      search: 'кио',
    })
    expect(hits).toHaveLength(1)
    expect(hits[0].provenance).toBe('demo')
  })
})
