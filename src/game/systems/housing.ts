import { ref } from 'vue'
import * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { surfaceHeightAt } from '@/dream/worldKit'
import { getState, setState } from '@/use/useEpicState'
import { goldCount, addGold } from '@/game/systems/inventory'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { ALL_G2_PROPS } from '@/dream/g2props'
import { PROP_COLLIDERS, isChestProp } from '@/game/systems/levelEditor'
import { interiorBounds } from '@/dream/g2props/housing'
import { chestMobsiId, defineMobsi } from '@/game/systems/mobsi'
import { gameEvents } from '@/game/events'

/**
 * HOUSING — town-only home ownership + furnishing.
 *
 * Three buyable houses (small / middle / villa) exist as level-editor props the
 * OWNER places; this module makes a placed house BUYABLE (deduct gold), then —
 * once owned — SELLABLE at 60% and FURNISHABLE from a shop of decor the player
 * buys with gold and places inside via the HousingEditor (a scoped clone of the
 * level editor: place-where-you-look, F grab, G drop, Q/E rotate, X delete).
 *
 * TWO layers:
 *  • a PURE state layer (ownership + furniture counts + placement descriptors)
 *    persisted in ONE blob `dream_housing`, unit-tested with no THREE/engine; and
 *  • a THREE PLACEMENT engine that spawns/moves/removes furniture meshes for the
 *    house the player is inside, confined to the house's interior AABB.
 *
 * A house instance is keyed by `propId@x@z` (rounded) — stable across reloads and
 * unique per placed house, so ownership + furniture ride along in cloud saves.
 */

// ── catalogs ────────────────────────────────────────────────────────────────
export interface HouseDef { propId: string; nameKey: string; price: number }
export const HOUSES: HouseDef[] = [
  { propId: 'houseSmall', nameKey: 'small', price: 1000 },
  { propId: 'houseMiddle', nameKey: 'middle', price: 5000 },
  { propId: 'houseVilla', nameKey: 'villa', price: 25000 }
]
export const housePrice = (propId: string): number => HOUSES.find((h) => h.propId === propId)?.price ?? 0
/** Resale fraction of the original price. */
export const SELL_FACTOR = 0.6
export const sellRefund = (propId: string): number => Math.round(housePrice(propId) * SELL_FACTOR)

export interface FurnitureDef {
  /** g2props prop id used to build the mesh (also the count / palette key). */
  propId: string
  nameKey: string
  price: number
  /** 'wall' items snap to the nearest interior wall + face inward; 'floor' items
   *  drop where you look. */
  mount: 'floor' | 'wall'
}
export const FURNITURE: FurnitureDef[] = [
  { propId: 'bed', nameKey: 'bed', price: 120, mount: 'floor' },
  { propId: 'plankTable', nameKey: 'table', price: 80, mount: 'floor' },
  { propId: 'stool', nameKey: 'stool', price: 30, mount: 'floor' },
  { propId: 'wardrobe', nameKey: 'cupboard', price: 150, mount: 'floor' },
  { propId: 'chest', nameKey: 'chest', price: 100, mount: 'floor' },
  { propId: 'shelfMedium', nameKey: 'shelf', price: 90, mount: 'floor' },
  { propId: 'wallTorch', nameKey: 'wallTorch', price: 40, mount: 'wall' },
  { propId: 'tapestry', nameKey: 'wallCarpet', price: 90, mount: 'wall' },
  { propId: 'rug', nameKey: 'floorCarpet', price: 70, mount: 'floor' },
  { propId: 'roundCarpet', nameKey: 'roundCarpet', price: 60, mount: 'floor' },
  { propId: 'candleHolder', nameKey: 'candle', price: 25, mount: 'floor' }
]
export const furnitureDef = (propId: string): FurnitureDef | undefined => FURNITURE.find((f) => f.propId === propId)

// ── persisted state ─────────────────────────────────────────────────────────
export const HOUSING_KEY = 'dream_housing'
export interface HPlacement { propId: string; x: number; z: number; rot: number; y: number }
interface HousingSave {
  /** houseId → house propId (its price + shell). */
  owned: Record<string, string>
  /** houseId → propId → total COUNT bought (available = bought − placed). */
  furniture: Record<string, Record<string, number>>
  /** houseId → placed furniture descriptors. */
  placements: Record<string, HPlacement[]>
}
const emptySave = (): HousingSave => ({ owned: {}, furniture: {}, placements: {} })
const load = (): HousingSave => {
  const raw = getState<Partial<HousingSave> | null>(HOUSING_KEY, null)
  if (!raw || typeof raw !== 'object') return emptySave()
  return { owned: raw.owned ?? {}, furniture: raw.furniture ?? {}, placements: raw.placements ?? {} }
}
let save: HousingSave = load()
const persist = (): void => setState(HOUSING_KEY, save)

/** Monotonic version bumped on every state change — UI reads it in computeds so
 *  they recompute over the plain-object mutations. */
export const housingVersion = ref(0)
const bump = (): void => { housingVersion.value++ }

/** Re-read after a cloud hydrate (mirrors reloadInventory). */
export const reloadHousing = (): void => { save = load(); bump() }
/** Test/dev reset. */
export const __resetHousing = (): void => { save = emptySave(); persist(); bump() }

// ── house instance id ───────────────────────────────────────────────────────
const r1 = (n: number): number => Math.round(n * 10) / 10
export const houseIdAt = (propId: string, x: number, z: number): string => `${propId}@${r1(x)}@${r1(z)}`

// ── pure ownership + furniture API (testable) ───────────────────────────────
export const isOwned = (houseId: string): boolean => !!save.owned[houseId]
export const ownedHouseIds = (): string[] => Object.keys(save.owned)
export const housePropIdOf = (houseId: string): string | undefined => save.owned[houseId]

export const buyHouse = (houseId: string, propId: string): { ok: boolean; reason?: 'owned' | 'gold' } => {
  if (save.owned[houseId]) return { ok: false, reason: 'owned' }
  const price = housePrice(propId)
  if (goldCount.value < price) return { ok: false, reason: 'gold' }
  addGold(-price)
  save.owned[houseId] = propId
  save.furniture[houseId] ??= {}
  save.placements[houseId] ??= []
  persist(); bump()
  return { ok: true }
}

export const sellHouse = (houseId: string): { ok: boolean; refund: number } => {
  const propId = save.owned[houseId]
  if (!propId) return { ok: false, refund: 0 }
  const refund = sellRefund(propId)
  delete save.owned[houseId]
  delete save.furniture[houseId]
  delete save.placements[houseId]
  addGold(refund)
  persist(); bump()
  return { ok: true, refund }
}

export const buyFurniture = (houseId: string, propId: string): { ok: boolean; reason?: 'notOwned' | 'unknown' | 'gold' } => {
  if (!save.owned[houseId]) return { ok: false, reason: 'notOwned' }
  const def = furnitureDef(propId)
  if (!def) return { ok: false, reason: 'unknown' }
  if (goldCount.value < def.price) return { ok: false, reason: 'gold' }
  addGold(-def.price)
  const f = (save.furniture[houseId] ??= {})
  f[propId] = (f[propId] ?? 0) + 1
  persist(); bump()
  return { ok: true }
}

/** Total bought (placed + unplaced). */
export const ownedFurniture = (houseId: string, propId: string): number => save.furniture[houseId]?.[propId] ?? 0
export const placedFurnitureCount = (houseId: string, propId: string): number =>
  (save.placements[houseId] ?? []).filter((p) => p.propId === propId).length
/** Still available to place (recycles as pieces are removed). */
export const availableFurniture = (houseId: string, propId: string): number =>
  ownedFurniture(houseId, propId) - placedFurnitureCount(houseId, propId)
export const hasAnyFurniture = (houseId: string): boolean =>
  Object.values(save.furniture[houseId] ?? {}).some((n) => n > 0)
export const housePlacements = (houseId: string): HPlacement[] => save.placements[houseId] ?? []

const addPlacementState = (houseId: string, pl: HPlacement): boolean => {
  if (availableFurniture(houseId, pl.propId) <= 0) return false
  ;(save.placements[houseId] ??= []).push(pl)
  persist(); bump()
  return true
}
const removePlacementByRef = (houseId: string, pl: HPlacement): void => {
  const list = save.placements[houseId]
  if (!list) return
  const i = list.indexOf(pl)
  if (i >= 0) { list.splice(i, 1); persist(); bump() }
}

/** Record a furniture placement at the STATE level (no mesh) — succeeds only if a
 *  piece is available. The THREE engine wraps this; also the unit-test entry. */
export const addHousingPlacement = (houseId: string, pl: HPlacement): boolean => addPlacementState(houseId, pl)
/** Remove a placement by index → recycles its count. State-level twin of
 *  `removeHousing` for tests. */
export const removeHousingPlacementAt = (houseId: string, index: number): boolean => {
  const list = save.placements[houseId]
  if (!list || index < 0 || index >= list.length) return false
  list.splice(index, 1)
  persist(); bump()
  return true
}

// ═══ THREE placement engine ══════════════════════════════════════════════════
export interface PlacedHouseRef { propId: string; x: number; z: number; rot: number; y: number }
/** Nearest placed house to (x,z) within `maxDist` — for the sign→house link. */
export const nearestHouseTo = (
  houses: PlacedHouseRef[], x: number, z: number, maxDist = 16
): { houseId: string; propId: string; x: number; z: number; rot: number; y: number } | null => {
  let best: PlacedHouseRef | null = null
  let bd = maxDist * maxDist
  for (const h of houses) {
    const d = (h.x - x) ** 2 + (h.z - z) ** 2
    if (d < bd) { bd = d; best = h }
  }
  return best ? { houseId: houseIdAt(best.propId, best.x, best.z), ...best } : null
}

interface PlacedFurn { node: THREE.Object3D; colliders: Aabb[]; interId: string; pl: HPlacement }
interface HouseRecord {
  houseId: string
  propId: string
  bounds: { x0: number; z0: number; x1: number; z1: number }
  y: number
  placed: PlacedFurn[]
}
const records = new Map<string, HouseRecord>()
let engineRef: DreamEngine | null = null
let seq = 0
let held: PlacedFurn | null = null

/** Reactive editor state (mirrors levelEditor's editorMode/editorSelected). */
export const housingEditorActive = ref(false)
export const housingSelected = ref('')
export const housingRotation = ref(0)
export const activeHouseId = ref('')

// i18n label hook so aimed furniture shows a translated name (set by the scene).
let furnitureNamer: ((propId: string) => string) | null = null
export const setFurnitureNamer = (fn: ((propId: string) => string) | null): void => { furnitureNamer = fn }
const furnitureNameOf = (propId: string): string =>
  furnitureNamer?.(propId) ?? ALL_G2_PROPS.find((p) => p.id === propId)?.name ?? propId
// i18n "Open" verb for the [E] prompt on a placed storage chest (set by scene).
let chestOpenText: (() => string) | null = null
export const setHousingChestText = (fn: typeof chestOpenText): void => { chestOpenText = fn }

export const bindHousing = (engine: DreamEngine): void => { engineRef = engine }

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/** The crosshair point projected onto the interior floor, CLAMPED to the house's
 *  interior AABB. A wall-mount piece additionally snaps to the nearest wall and
 *  faces inward; a floor piece keeps the player's chosen yaw. */
/** Is this node the transient placement ghost or the piece currently being moved?
 *  Those must be excluded from the surface raycast (you can't drop onto yourself —
 *  a TALL item's ghost would otherwise catch the ray and stack the real piece on
 *  top of its own preview). The ghost is caught reliably by its shared material. */
const isTransient = (o: THREE.Object3D): boolean => {
  if ((o as THREE.Mesh).material === GHOST_MAT) return true
  for (let n: THREE.Object3D | null = o; n; n = n.parent) {
    if (n === previewNode || (held && n === held.node)) return true
  }
  return false
}

const aimInHouse = (rec: HouseRecord): { x: number; z: number; y: number; rot: number } => {
  const feet = engineRef!.player.y
  const pt = engineRef!.groundAimPoint(9, feet)
  let x = clamp(pt.x, rec.bounds.x0, rec.bounds.x1)
  let z = clamp(pt.z, rec.bounds.z0, rec.bounds.z1)
  let rot = housingRotation.value
  const def = furnitureDef(housingSelected.value) ?? furnitureDef(held?.pl.propId ?? '')
  if (def?.mount === 'wall') {
    const dL = x - rec.bounds.x0, dR = rec.bounds.x1 - x
    const dB = z - rec.bounds.z0, dF = rec.bounds.z1 - z
    const m = Math.min(dL, dR, dB, dF)
    if (m === dL) { x = rec.bounds.x0 + 0.06; rot = Math.PI / 2 }
    else if (m === dR) { x = rec.bounds.x1 - 0.06; rot = -Math.PI / 2 }
    else if (m === dB) { z = rec.bounds.z0 + 0.06; rot = 0 }
    else { z = rec.bounds.z1 - 0.06; rot = Math.PI }
    const wy = surfaceHeightAt(engineRef!.getWorld().surfaces, x, z, feet + 0.3)
    return { x, z, y: Math.max(wy, rec.y), rot }
  }
  // FLOOR / SURFACE items: raycast the ACTUAL surface under the crosshair and drop
  // the piece ON it (a hair above, to avoid z-fighting) — this puts a carpet on
  // the floor instead of under it, and lets a candle sit on a TABLE top. Only a
  // roughly-HORIZONTAL hit counts (`ny` up), so a floor item never sticks to a
  // wall; a wall/miss falls through to the floor beneath the crosshair. Skip the
  // ghost + the held piece.
  const hit = engineRef!.raycastSurface(isTransient)
  const inB = hit && hit.x >= rec.bounds.x0 - 0.4 && hit.x <= rec.bounds.x1 + 0.4 &&
    hit.z >= rec.bounds.z0 - 0.4 && hit.z <= rec.bounds.z1 + 0.4
  if (hit && inB && hit.ny > 0.5) {
    return { x: clamp(hit.x, rec.bounds.x0, rec.bounds.x1), z: clamp(hit.z, rec.bounds.z0, rec.bounds.z1), y: hit.y + 0.012, rot }
  }
  // fallback (aimed at a wall / off a surface): drop onto the house floor top
  // (rec.y is the placed house's y; its floor slab tops out ~0.11 above that).
  return { x, z, y: rec.y + 0.11, rot }
}

const addColliders = (pl: HPlacement): Aabb[] => {
  const cd = PROP_COLLIDERS[pl.propId]
  if (!cd || !engineRef) return []
  const world = engineRef.getWorld()
  const c = Math.abs(Math.cos(pl.rot)), s = Math.abs(Math.sin(pl.rot))
  const ew = cd.hw * c + cd.hd * s, ed = cd.hd * c + cd.hw * s
  const col: Aabb = { x0: pl.x - ew, z0: pl.z - ed, x1: pl.x + ew, z1: pl.z + ed, y0: pl.y, y1: pl.y + cd.h }
  world.colliders.push(col)
  return [col]
}
const dropColliders = (pf: PlacedFurn): void => {
  const world = engineRef?.getWorld()
  if (!world) return
  for (const c of pf.colliders) { const i = world.colliders.indexOf(c); if (i >= 0) world.colliders.splice(i, 1) }
}

const spawnFurnitureMesh = (rec: HouseRecord, pl: HPlacement): PlacedFurn | null => {
  const prop = ALL_G2_PROPS.find((p) => p.id === pl.propId)
  if (!prop || !engineRef) return null
  const node = prop.build()
  node.position.set(pl.x, pl.y, pl.z)
  node.rotation.y = pl.rot
  node.userData.g2name = pl.propId
  engineRef.getWorld().group.add(node)
  const interId = `house-furn-${++seq}`
  const colliders = addColliders(pl)
  // a storage chest is a REAL container: it gets a position-stable mobsi (its
  // stored items persist across reloads via `dream_mobsi`, keyed by spot so a
  // fresh `house-furn-N` id each load doesn't orphan them) and, outside the
  // housing editor, an [E] that opens the deposit/withdraw panel. Other
  // furniture keeps the editor-only grab/remove behaviour.
  const isChest = isChestProp(pl.propId)
  if (isChest) defineMobsi({ id: chestMobsiId(pl.propId, pl.x, pl.z), kind: 'chest', loot: [] })
  registerInteractable({
    id: interId, kind: 'prop', x: pl.x, z: pl.z, y: pl.y, labelY: 1.0, radius: Math.max(1.4, prop.footprint + 1.2),
    focusName: () => furnitureNameOf(pl.propId),
    prompt: () => (housingEditorActive.value ? 'F move · X remove' : (isChest ? `[E] ${chestOpenText?.() ?? 'Open'}` : '')),
    // chests stay interactable in normal play (to open); other furniture is an
    // editor-only grab/remove target
    enabled: () => housingEditorActive.value || isChest,
    onInteract: isChest
      ? () => { if (!housingEditorActive.value) gameEvents.emit('chest:open', { id: chestMobsiId(pl.propId, pl.x, pl.z) }) }
      : undefined
  })
  const pf: PlacedFurn = { node, colliders, interId, pl }
  rec.placed.push(pf)
  return pf
}

const spawnRecord = (houseId: string, h: PlacedHouseRef): void => {
  const bounds = interiorBounds(h.propId, h.x, h.z, h.rot)
  if (!bounds) return
  const rec: HouseRecord = { houseId, propId: h.propId, bounds, y: h.y, placed: [] }
  records.set(houseId, rec)
  for (const pl of housePlacements(houseId)) spawnFurnitureMesh(rec, pl)
}
const despawnRecord = (houseId: string): void => {
  const rec = records.get(houseId)
  if (!rec) return
  const world = engineRef?.getWorld()
  for (const pf of rec.placed) {
    world?.group.remove(pf.node)
    dropColliders(pf)
    unregisterInteractable(pf.interId)
  }
  records.delete(houseId)
}

/**
 * Reconcile the spawned house records with the world's placed houses: spawn a
 * record (and its saved furniture) for every OWNED house, drop any record whose
 * house was sold or removed. Call after the level editor restores placements and
 * after any buy/sell.
 */
export const syncHouses = (houses: PlacedHouseRef[]): void => {
  if (!engineRef) return
  const wanted = new Set<string>()
  for (const h of houses) {
    const houseId = houseIdAt(h.propId, h.x, h.z)
    if (!isOwned(houseId)) continue
    wanted.add(houseId)
    if (!records.has(houseId)) spawnRecord(houseId, h)
  }
  for (const id of [...records.keys()]) if (!wanted.has(id)) despawnRecord(id)
}

/** The owned house whose interior contains (x,z), or null. */
export const houseContaining = (x: number, z: number): string | null => {
  for (const [id, rec] of records) {
    const b = rec.bounds
    if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return id
  }
  return null
}
export const interiorBoundsOf = (houseId: string): HouseRecord['bounds'] | null => records.get(houseId)?.bounds ?? null

// ── palette + placement ops (called by HousingEditor.vue + the scene keys) ────
/** Furniture the active house has bought (the palette). */
export const housingCatalog = (): FurnitureDef[] => {
  const id = activeHouseId.value
  return FURNITURE.filter((f) => ownedFurniture(id, f.propId) > 0)
}
export const rotateHousing = (deg: number): void => { housingRotation.value += (deg * Math.PI) / 180 }
export const isHoldingHousing = (): boolean => held !== null

export const placeHousingSelected = (): string | null => {
  const rec = records.get(activeHouseId.value)
  if (!rec || !housingSelected.value) return null
  if (availableFurniture(rec.houseId, housingSelected.value) <= 0) return null
  const a = aimInHouse(rec)
  const pl: HPlacement = { propId: housingSelected.value, x: a.x, z: a.z, rot: a.rot, y: a.y }
  if (!addPlacementState(rec.houseId, pl)) return null
  spawnFurnitureMesh(rec, pl)
  return furnitureNameOf(pl.propId)
}

export const grabHousing = (interId: string): boolean => {
  const rec = records.get(activeHouseId.value)
  if (!rec || held) return false
  const idx = rec.placed.findIndex((p) => p.interId === interId)
  if (idx < 0) return false
  const pf = rec.placed[idx]!
  dropColliders(pf)
  unregisterInteractable(pf.interId)
  rec.placed.splice(idx, 1)
  removePlacementByRef(rec.houseId, pf.pl) // free the count while carried
  held = pf
  housingRotation.value = pf.pl.rot
  return true
}

export const dropHousing = (): string | null => {
  const rec = records.get(activeHouseId.value)
  if (!held || !rec) return null
  const a = aimInHouse(rec)
  const pl: HPlacement = { propId: held.pl.propId, x: a.x, z: a.z, rot: a.rot, y: a.y }
  engineRef?.getWorld().group.remove(held.node)
  held = null
  if (!addPlacementState(rec.houseId, pl)) return null
  spawnFurnitureMesh(rec, pl)
  return furnitureNameOf(pl.propId)
}

export const deleteHousingHeld = (): boolean => {
  if (!held) return false
  engineRef?.getWorld().group.remove(held.node)
  held = null // its count was already recycled on grab
  return true
}

/** Remove a placed piece by its interactable id → recycles its count. */
export const removeHousing = (interId: string): boolean => {
  const rec = records.get(activeHouseId.value)
  if (!rec) return false
  const idx = rec.placed.findIndex((p) => p.interId === interId)
  if (idx < 0) return false
  const pf = rec.placed[idx]!
  dropColliders(pf)
  unregisterInteractable(pf.interId)
  engineRef?.getWorld().group.remove(pf.node)
  rec.placed.splice(idx, 1)
  removePlacementByRef(rec.houseId, pf.pl)
  return true
}
export const isPlacedHousing = (interId: string): boolean =>
  records.get(activeHouseId.value)?.placed.some((p) => p.interId === interId) ?? false
/** Dev/QA: interactable ids of the active house's placed furniture (headless
 *  smoke scripts drive `removeHousing` with these). */
export const housingPlacedIds = (): string[] =>
  (records.get(activeHouseId.value)?.placed ?? []).map((p) => p.interId)

// ── green ghost preview ──────────────────────────────────────────────────────
const GHOST_MAT = new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.4, depthWrite: false, fog: false })
let previewNode: THREE.Object3D | null = null
let previewFor = ''
const removePreview = (): void => {
  if (previewNode) { engineRef?.getWorld().group.remove(previewNode); previewNode = null }
  previewFor = ''
}
const buildPreview = (propId: string): void => {
  removePreview()
  const prop = ALL_G2_PROPS.find((p) => p.id === propId)
  if (!prop || !engineRef) return
  const node = prop.build()
  node.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = GHOST_MAT })
  engineRef.getWorld().group.add(node)
  previewNode = node
  previewFor = propId
}
export const tickHousingPreview = (): void => {
  if (!engineRef || !housingEditorActive.value) { if (previewNode) removePreview(); return }
  const rec = records.get(activeHouseId.value)
  if (!rec) { if (previewNode) removePreview(); return }
  if (held) {
    if (previewNode) removePreview()
    const a = aimInHouse(rec)
    held.node.position.set(a.x, a.y, a.z)
    held.node.rotation.y = a.rot
    return
  }
  if (!housingSelected.value) { if (previewNode) removePreview(); return }
  if (previewFor !== housingSelected.value) buildPreview(housingSelected.value)
  if (previewNode) {
    const a = aimInHouse(rec)
    previewNode.position.set(a.x, a.y + 0.03, a.z)
    previewNode.rotation.y = a.rot
  }
}

export const clearHousing = (): void => {
  removePreview()
  if (held) { engineRef?.getWorld().group.remove(held.node); held = null }
  for (const id of [...records.keys()]) despawnRecord(id)
  records.clear()
  engineRef = null
  furnitureNamer = null
  housingEditorActive.value = false
  housingSelected.value = ''
  activeHouseId.value = ''
  housingRotation.value = 0
}
