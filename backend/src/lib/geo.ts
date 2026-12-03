/** Great-circle distance in metres between two WGS-84 points (2GIS/OSM). */
export function distanceM(
  a: { longitude: number; latitude: number },
  b: { longitude: number; latitude: number },
): number {
  const toRad = Math.PI / 180
  const dLat = (b.latitude - a.latitude) * toRad
  const dLng = (b.longitude - a.longitude) * toRad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * toRad) * Math.cos(b.latitude * toRad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Calendar day in Yakutsk (UTC+9) — one visit reward per place per day. */
export function yakutskDay(now: number): string {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10)
}
