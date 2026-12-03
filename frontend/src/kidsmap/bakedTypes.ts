/** Shape of the OSM-derived Yakutsk map baked by scripts/bake-yakutsk.py. */
export type BakedLayerName =
  | 'water'
  | 'built'
  | 'water_edge'
  | 'river_line'
  | 'stream'
  | 'wood'
  | 'sand'
  | 'wetland'
  | 'park'
  | 'pitch'
  | 'meadow'
  | 'residential'
  | 'industrial'
  | 'aerodrome'
  | 'runway'
  | 'taxiway'
  | 'rail'
  | 'bridge'
  | 'path'
  | 'road_major'
  | 'road_secondary'
  | 'road_tertiary'
  | 'road_minor'
  | 'road_pedestrian'
  | 'road_service'
  | 'road_track'

export type BakedMap = {
  /** SVG path data in world metres (see geo.ts), one string per layer. */
  layers: Partial<Record<BakedLayerName, string>>
  /** Building footprints grouped in ~800 m cells: [minX, minY, maxX, maxY] + path. */
  buildings?: Array<{ b: [number, number, number, number]; d: string }>
  /** Names of main streets, placed at the middle of their longest piece. */
  labels: Array<{ text: string; x: number; y: number; len: number }>
}
