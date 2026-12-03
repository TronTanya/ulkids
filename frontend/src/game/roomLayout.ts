/** Normalized room coordinates: x/y in 0–1 relative to the stage box. */

export type RoomPoint = { x: number; y: number }

/** Walkable floor band — keeps the kitten clear of HUD, beanbag, and deep furniture. */
export const FLOOR = {
  minX: 0.22,
  maxX: 0.78,
  minY: 0.58,
  maxY: 0.88,
} as const

export const BED_POINT: RoomPoint = { x: 0.5, y: 0.62 }
/** Painted yarn ball on room.jpg (centroid). */
export const YARN_POINT: RoomPoint = { x: 0.89, y: 0.75 }
export const RUG_POINT: RoomPoint = { x: 0.5, y: 0.62 }
/** Painted food bowl on room.jpg (centroid). */
export const BOWL_POINT: RoomPoint = { x: 0.145, y: 0.775 }

export const DEFAULT_PET_POINT: RoomPoint = { x: 0.5, y: 0.62 }

const OBSTACLES: Array<{ x: number; y: number; r: number }> = [
  { x: 0.28, y: 0.52, r: 0.14 }, // beanbag
  { x: 0.78, y: 0.48, r: 0.12 }, // bed headboard zone
]

export function clampToFloor(point: RoomPoint): RoomPoint {
  return {
    x: Math.min(FLOOR.maxX, Math.max(FLOOR.minX, point.x)),
    y: Math.min(FLOOR.maxY, Math.max(FLOOR.minY, point.y)),
  }
}

function hitsObstacle(point: RoomPoint): boolean {
  return OBSTACLES.some((o) => {
    const dx = point.x - o.x
    const dy = point.y - o.y
    return dx * dx + dy * dy < o.r * o.r
  })
}

export function nearestWalkable(point: RoomPoint): RoomPoint {
  let best = clampToFloor(point)
  if (!hitsObstacle(best)) return best

  let found = best
  let bestDist = Number.POSITIVE_INFINITY
  for (let i = 0; i < 36; i += 1) {
    const angle = (i / 36) * Math.PI * 2
    for (const radius of [0.06, 0.1, 0.16, 0.22]) {
      const candidate = clampToFloor({
        x: point.x + Math.cos(angle) * radius,
        y: point.y + Math.sin(angle) * radius,
      })
      if (hitsObstacle(candidate)) continue
      const dx = candidate.x - point.x
      const dy = candidate.y - point.y
      const dist = dx * dx + dy * dy
      if (dist < bestDist) {
        bestDist = dist
        found = candidate
      }
    }
  }
  return found
}

export function randomFloorPoint(rng = Math.random): RoomPoint {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const point = clampToFloor({
      x: FLOOR.minX + rng() * (FLOOR.maxX - FLOOR.minX),
      y: FLOOR.minY + rng() * (FLOOR.maxY - FLOOR.minY),
    })
    if (!hitsObstacle(point)) return point
  }
  return { ...RUG_POINT }
}

export function distance(a: RoomPoint, b: RoomPoint): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

/** Depth scale: farther up the floor → slightly smaller. */
export function depthScale(y: number): number {
  const t = (y - FLOOR.minY) / (FLOOR.maxY - FLOOR.minY)
  return 0.82 + Math.min(1, Math.max(0, t)) * 0.28
}
