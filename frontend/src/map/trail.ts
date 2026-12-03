/**
 * Builds a closed "adventure trail" loop through the places, ordered by angle
 * around their centroid so the dashed path doesn't cross itself.
 */
export function buildAdventureTrail(
  points: Array<[number, number]>,
): Array<[number, number]> {
  if (points.length < 2) return []
  const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length
  const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length
  const sorted = [...points].sort(
    (a, b) =>
      Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx),
  )
  return points.length > 2 ? [...sorted, sorted[0]] : sorted
}
