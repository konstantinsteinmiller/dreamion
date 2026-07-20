/**
 * MAP registry — Gothic-2-style parchment maps. Each map is an inventory item
 * (bought from Bartok or found); pressing M (or using the item) opens the
 * matching map for the CURRENT area if the player owns it, and a contrasty arrow
 * marks where the player stands + which way they face.
 *
 * REGISTRATION is the whole trick: the arrow is only meaningful if the art lines
 * up with the world. `world` is the world-coordinate rect the ART was drawn to
 * cover; `imgRect` is where that rect sits inside the parchment texture (0..1, so
 * the decorative border is excluded). The overlay maps a player at world (x,z) to
 *   u = (x - world.x0) / (world.x1 - world.x0)
 *   v = (z - world.z0) / (world.z1 - world.z0)
 *   px% = (imgRect.x + u*imgRect.w) * 100 ,  py% = (imgRect.y + v*imgRect.h) * 100
 * Map "up" = world -z (north-up), so a player facing -z (yaw 0) shows an up arrow.
 *
 * Per-floor `world` bounds are the dungeon's real `world.bounds` (read live at
 * open time too, so the art and the transform can't drift). The values here are
 * the bounds each floor's ART was authored against.
 */

export interface MapRect { x: number; y: number; w: number; h: number }
export interface MapBounds { x0: number; z0: number; x1: number; z1: number }

export interface MapDef {
  id: string
  /** Inventory item that IS this map (ownership gate). */
  itemId: string
  /** Texture base name under public/images/dream (no `item-`/lod suffix). */
  texture: string
  /** i18n key (under `dream.map`) for the map's title. */
  labelKey: string
  /** Which scene this map is for. */
  scene: 'town' | 'dungeon'
  /** Dungeon floor (1..9) when scene === 'dungeon'. */
  floor?: number
  /** World rect the art covers (for the arrow transform). */
  world: MapBounds
  /** Where that rect sits inside the parchment texture (0..1). */
  imgRect: MapRect
  /** Named places drawn as crisp i18n HTML over the art (key under `dream.map.lm`). */
  landmarks?: { key: string; x: number; z: number }[]
}

// town landmarks — captured from dreamisWorld's building labels (registered).
const TOWN_LANDMARKS = [
  { key: 'barracks', x: 24, z: 12 }, { key: 'prison', x: 24, z: 24 }, { key: 'trader', x: -24, z: 16 },
  { key: 'tavern', x: 12, z: 13 }, { key: 'smithy', x: -22, z: 0 }, { key: 'armoury', x: 22, z: 0 },
  { key: 'alchemist', x: -22, z: -11 }, { key: 'huntersLodge', x: -13, z: -52 }, { key: 'courthouse', x: -24, z: -22 },
  { key: 'mayorManor', x: -15, z: -39 }, { key: 'fineGoods', x: 24, z: -22 }, { key: 'estate', x: -30, z: -32 },
  { key: 'mageTower', x: -28, z: -57.5 }, { key: 'guild', x: 14, z: -48 }
]

// The registered playfield inside every parchment (same border inset for all),
// so the ink art is authored into this sub-rect and the transform matches.
// EXPORTED so the fog-of-war layers (minimap + full-map mask) register their
// grid to the exact same sub-rect the ink art was drawn into.
export const FIELD: MapRect = { x: 0.085, y: 0.085, w: 0.83, h: 0.83 }

export const MAPS: readonly MapDef[] = [
  {
    id: 'town',
    itemId: 'itwr_map',
    texture: 'map-town',
    labelKey: 'town',
    scene: 'town',
    world: { x0: -92, z0: -104, x1: 92, z1: 72 },
    imgRect: FIELD,
    landmarks: TOWN_LANDMARKS
  },
  // dungeon floors 1..9 — `world` = each floor's REAL runtime bounds (captured).
  // The overlay also passes the live `world.bounds` at open time, so the arrow
  // can't drift even if a floor's extent is retuned.
  { id: 'floor1', itemId: 'itwr_mapFloor1', texture: 'map-floor1', labelKey: 'floor1', scene: 'dungeon', floor: 1, world: { x0: -48, z0: -82.5, x1: 48, z1: 9 }, imgRect: FIELD },
  { id: 'floor2', itemId: 'itwr_mapFloor2', texture: 'map-floor2', labelKey: 'floor2', scene: 'dungeon', floor: 2, world: { x0: -34, z0: -70, x1: 34, z1: 8 }, imgRect: FIELD },
  { id: 'floor3', itemId: 'itwr_mapFloor3', texture: 'map-floor3', labelKey: 'floor3', scene: 'dungeon', floor: 3, world: { x0: -40, z0: -66, x1: 40, z1: 8 }, imgRect: FIELD },
  { id: 'floor4', itemId: 'itwr_mapFloor4', texture: 'map-floor4', labelKey: 'floor4', scene: 'dungeon', floor: 4, world: { x0: -20.4, z0: -38.4, x1: 20.4, z1: 2.4 }, imgRect: FIELD },
  { id: 'floor5', itemId: 'itwr_mapFloor5', texture: 'map-floor5', labelKey: 'floor5', scene: 'dungeon', floor: 5, world: { x0: -26.4, z0: -50.4, x1: 26.4, z1: 2.4 }, imgRect: FIELD },
  { id: 'floor6', itemId: 'itwr_mapFloor6', texture: 'map-floor6', labelKey: 'floor6', scene: 'dungeon', floor: 6, world: { x0: -32.4, z0: -62.4, x1: 32.4, z1: 2.4 }, imgRect: FIELD },
  { id: 'floor7', itemId: 'itwr_mapFloor7', texture: 'map-floor7', labelKey: 'floor7', scene: 'dungeon', floor: 7, world: { x0: -41.8, z0: -84.4, x1: 41.8, z1: 1.2 }, imgRect: FIELD },
  { id: 'floor8', itemId: 'itwr_mapFloor8', texture: 'map-floor8', labelKey: 'floor8', scene: 'dungeon', floor: 8, world: { x0: -33.2, z0: -65.2, x1: 33.2, z1: 3.2 }, imgRect: FIELD },
  { id: 'floor9', itemId: 'itwr_mapFloor9', texture: 'map-floor9', labelKey: 'floor9', scene: 'dungeon', floor: 9, world: { x0: -36.2, z0: -72.2, x1: 36.2, z1: 3.2 }, imgRect: FIELD }
]

export const mapById = (id: string): MapDef | undefined => MAPS.find((m) => m.id === id)
export const townMap = (): MapDef => MAPS[0]!
export const floorMap = (floor: number): MapDef | undefined => MAPS.find((m) => m.floor === floor)

/** All dungeon-floor maps (the "series of floors"), in floor order. Derived from
 *  MAPS so it scales automatically when more floors (and their maps) are added —
 *  nothing here hardcodes the count. The fog-of-war grids key off these. */
export const dungeonMaps = (): MapDef[] =>
  MAPS.filter((m) => m.scene === 'dungeon').sort((a, b) => (a.floor ?? 0) - (b.floor ?? 0))

/** The world rect a floor's fog grid is registered against — the same bounds the
 *  floor's ART was authored to, so revealed cells line up with the ink plan. */
export const floorFogBounds = (floor: number): MapBounds | undefined => floorMap(floor)?.world
