import { describe, expect, it } from 'vitest'
import {
  DEFAULT_VIEW,
  edgePoint,
  insideExtent,
  panBy,
  project,
  screenToWorld,
  transformAround,
  unproject,
  worldToScreen,
  WORLD_MAX,
  WORLD_MIN,
} from './geo'

describe('kids map geo', () => {
  it('projects WGS-84 (2GIS) coordinates and back', () => {
    const ll: [number, number] = [129.74635, 62.03048]
    const back = unproject(project(ll))
    expect(back[0]).toBeCloseTo(ll[0], 6)
    expect(back[1]).toBeCloseTo(ll[1], 6)
  })

  it('screen ↔ world are inverse for a rotated view', () => {
    const view = { x: 120, y: -340, s: 0.3, r: 37 }
    const w = worldToScreen([500, 200], view, 360, 480)
    const back = screenToWorld(w, view, 360, 480)
    expect(back[0]).toBeCloseTo(500, 6)
    expect(back[1]).toBeCloseTo(200, 6)
  })

  it('keeps the pinch point fixed while zooming and rotating', () => {
    const anchor: [number, number] = [100, 150]
    const before = screenToWorld(anchor, DEFAULT_VIEW, 360, 480)
    const next = transformAround(DEFAULT_VIEW, anchor, 1.5, 30, 360, 480)
    const after = screenToWorld(anchor, next, 360, 480)
    expect(after[0]).toBeCloseTo(before[0], 4)
    expect(after[1]).toBeCloseTo(before[1], 4)
    expect(next.r).toBeCloseTo(30)
  })

  it('cannot pan away from Yakutsk', () => {
    const v = panBy(DEFAULT_VIEW, 1e7, 1e7)
    expect(v.x).toBeGreaterThanOrEqual(WORLD_MIN[0])
    expect(v.y).toBeGreaterThanOrEqual(WORLD_MIN[1])
    expect(v.x).toBeLessThanOrEqual(WORLD_MAX[0])
    expect(v.y).toBeLessThanOrEqual(WORLD_MAX[1])
  })

  it('puts far places (zoo) on the map edge', () => {
    const zoo: [number, number] = [129.351849, 61.678147]
    expect(insideExtent(zoo)).toBe(false)
    const [x, y] = edgePoint(zoo)
    expect(x).toBeGreaterThanOrEqual(WORLD_MIN[0])
    expect(y).toBeLessThanOrEqual(WORLD_MAX[1])
  })
})
