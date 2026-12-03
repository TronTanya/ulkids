import { describe, expect, it } from 'vitest'
import { buildAdventureTrail } from './trail'

describe('buildAdventureTrail', () => {
  it('returns empty for fewer than two points', () => {
    expect(buildAdventureTrail([])).toEqual([])
    expect(buildAdventureTrail([[1, 1]])).toEqual([])
  })

  it('connects two points without closing', () => {
    expect(buildAdventureTrail([[0, 0], [1, 1]])).toHaveLength(2)
  })

  it('closes a loop ordered by angle around the centroid', () => {
    const trail = buildAdventureTrail([
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
    expect(trail).toHaveLength(5)
    expect(trail[0]).toEqual(trail[4])
    expect(trail.slice(0, 4)).toEqual([
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ])
  })
})
