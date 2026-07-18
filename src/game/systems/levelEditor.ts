import { ref } from 'vue'
import * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { gameEvents } from '@/game/events'
import type { StationKind } from '@/game/data/recipes'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { G2Prop } from '@/dream/g2props/kit'
import type { WalkSurface } from '@/dream/worldKit'
import { surfaceHeightAt } from '@/dream/worldKit'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_EDITOR_KEY, DREAM_EDITOR_SEED_KEY } from '@/keys'

/**
 * In-game LEVEL EDITOR — toggled by TYPING the code word "cmonc". While on, a
 * palette of every registered object is shown; the player selects one and
 * places copies where they look (place key), or focuses a placed object and
 * removes it. Everything in the g2props registry is placeable.
 */

export const editorMode = ref(false)
export const editorSelected = ref<string>('')
/** Placement yaw (radians) shown by the ghost preview + applied on place. */
export const editorRotation = ref(0)

/** The full palette — every reinterpreted Gothic-2 object we have. */
export const editorCatalog = (): G2Prop[] => ALL_G2_PROPS

/** Rotate the placement preview: +/- degrees (mousewheel = 1°, Q/E = 90°). */
export const rotatePreview = (deg: number): void => { editorRotation.value += (deg * Math.PI) / 180 }

// ── code-word listener ("cmonc") ──
const CODE = 'cmonc'
let buffer = ''
let installed = false
let onToggle: ((on: boolean) => void) | null = null
const onKey = (e: KeyboardEvent): void => {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
  const tgt = e.target as HTMLElement | null
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return
  buffer = (buffer + e.key.toLowerCase()).slice(-CODE.length)
  if (buffer === CODE) { editorMode.value = !editorMode.value; buffer = ''; onToggle?.(editorMode.value) }
}
export const installEditorListener = (cb?: (on: boolean) => void): (() => void) => {
  onToggle = cb ?? null
  if (!installed) { window.addEventListener('keydown', onKey); installed = true }
  return () => { window.removeEventListener('keydown', onKey); installed = false; onToggle = null }
}

// ── placement / removal ──
/** Persisted placement DESCRIPTOR — the prop id + transform, plus optional
 *  `seedId` (a stable key for a DEFAULT placement the world seeds in) and
 *  `solid` (false = force NO blocking collider, e.g. a decoration you want the
 *  player to walk through). Placements rebuild from the live `prop.build()` on
 *  load, so they are references: edit a prop and every placed copy shows the
 *  new visual. */
export interface Placement { propId: string; x: number; z: number; rot: number; seedId?: string; solid?: boolean; y?: number }

/** Rigid props the player physically collides with (can't walk through). hw×hd
 *  are the solid half-extents (local x,z, before the placement's Y-rotation); h
 *  is the solid height — a HEIGHT-AWARE collider that blocks only up to h, so a
 *  tall wardrobe still lets you walk the mezzanine above it. `walk` also emits a
 *  flat walk-surface on top so the player can JUMP onto it (tables, counters,
 *  crates, barrels, chests). Props ABSENT here (stools, chairs, benches, banners,
 *  tapestries, thin braziers) stay passable — so seated NPCs keep their places. */
/** Exported so the placement-overlap test can reproduce `spawnPlacement`'s box
 *  math: a seeded prop's collider only exists at runtime, so `validateWorld` —
 *  which sees only `world.colliders` — structurally cannot catch a prop sunk
 *  into a wall. See tests/game/placement-overlaps.test.ts. */
export const PROP_COLLIDERS: Record<string, { hw: number; hd: number; h: number; walk?: boolean }> = {
  plankTable: { hw: 1.0, hd: 0.5, h: 0.78, walk: true },
  banquetTable: { hw: 1.25, hd: 0.55, h: 0.78, walk: true },
  roundTable: { hw: 0.62, hd: 0.62, h: 0.78, walk: true },
  nobleTable: { hw: 0.95, hd: 0.55, h: 0.78, walk: true },
  barCounter: { hw: 1.6, hd: 0.4, h: 1.12, walk: true },
  kitchenCounter: { hw: 1.0, hd: 0.4, h: 0.95, walk: true },
  crate: { hw: 0.46, hd: 0.46, h: 0.9, walk: true },
  barrel: { hw: 0.36, hd: 0.36, h: 0.9, walk: true },
  fatBarrel: { hw: 0.5, hd: 0.5, h: 1.0, walk: true },
  chest: { hw: 0.52, hd: 0.36, h: 0.7, walk: true },
  bookshelf: { hw: 0.66, hd: 0.26, h: 2.1 },
  shelfBig: { hw: 0.8, hd: 0.28, h: 2.1 },
  // arcane: the bench is a work surface (jumpable, like the other counters); the
  // racks are solid furniture. The alembic, mortar, book pile and banner stay
  // ABSENT on purpose — small/thin clutter you should be able to walk past — and
  // runeCircle is a floor working you must be able to stand in.
  alchemyBench: { hw: 0.98, hd: 0.42, h: 0.95, walk: true },
  // the woodworking bench is a work surface like the counters above (jumpable).
  // Sized to the PLANK TOP (1.7 × 0.64): the leg-vice chop and its tommy bar
  // overhang the front lip and must not block, exactly as on `workbench`.
  woodworkBench: { hw: 0.87, hd: 0.34, h: 0.8, walk: true },
  scrollRack: { hw: 0.48, hd: 0.22, h: 1.85 },
  potionShelf: { hw: 0.47, hd: 0.17, h: 1.75 },
  crystalBall: { hw: 0.32, hd: 0.32, h: 0.95 },
  orrery: { hw: 0.44, hd: 0.44, h: 1.6 },
  wineRack: { hw: 0.6, hd: 0.28, h: 1.6 },
  weaponRack: { hw: 0.62, hd: 0.22, h: 1.9 },
  armorRack: { hw: 0.46, hd: 0.34, h: 1.85 },
  wardrobe: { hw: 0.62, hd: 0.36, h: 2.0 },
  urn: { hw: 0.4, hd: 0.4, h: 1.1 },
  fireplace: { hw: 0.85, hd: 0.45, h: 1.5 },
  spitRoast: { hw: 0.75, hd: 0.4, h: 1.0 },
  noticeBoard: { hw: 0.75, hd: 0.18, h: 2.0 },
  marketStall: { hw: 1.3, hd: 0.7, h: 1.04, walk: true },
  handCart: { hw: 0.7, hd: 1.1, h: 0.86, walk: true },
  // rich-district landmarks: honest full-footprint blockers. The houses' boxes
  // cover the jettied upper storeys (slightly wider than the ground floor); the
  // castle's box spans curtain wall + corner towers (r 2.3 at ±11/±9) so you
  // can't clip through any masonry. The fountain's rim is jumpable.
  richHouseA: { hw: 3.75, hd: 3.25, h: 11 },
  richHouseB: { hw: 3.8, hd: 3.0, h: 10.4 },
  castle: { hw: 13.4, hd: 11.4, h: 16.5 },
  fountainNoble: { hw: 2.45, hd: 2.45, h: 0.9, walk: true },
  lanternNoble: { hw: 0.24, hd: 0.24, h: 3.0 }
}

/** Editor-placed crafting-station props → the `StationKind` whose CraftPanel
 *  they open. These are exactly the `crafting`/`kitchen` category station props
 *  in `g2props/smithy.ts` + `arcane.ts` that back a recipe station. A placed
 *  prop in this map becomes a FUNCTIONAL station: outside editor mode its [E]
 *  emits `craft:open` and the scene opens the same panel the hard-built town
 *  `world.stations` use (see WorldScene / GauntletScene). Props absent here
 *  (bellows, smelter, quench trough, ore heap…) stay decorative. */
export const STATION_PROP_KINDS: Record<string, StationKind> = {
  forge: 'forge',
  anvil: 'anvil',
  grindstone: 'grindstone',
  alchemyBench: 'alchemy',
  cauldron: 'cauldron',
  workbench: 'workbench',
  woodworkBench: 'woodwork',
  tanningRack: 'tanningRack'
}
interface Placed { id: string; node: THREE.Object3D; colliders: Aabb[]; surfaces: WalkSurface[]; desc: Placement }
let placed: Placed[] = []
let seq = 0
let engineRef: DreamEngine | null = null
let sceneKey = '' // which world these placements belong to ('world' | 'gauntlet' | …)

/** DEFAULT placements a scene seeds in (movable furniture that ships pre-placed).
 *  Keyed by scene; `version` lets us top up new defaults on later loads. */
const sceneDefaults = new Map<string, { version: number; items: Placement[] }>()
export const registerSceneDefaults = (key: string, version: number, items: Placement[]): void => {
  sceneDefaults.set(key, { version, items })
}
interface SeedMeta { v: number; removed: string[] }
const readSeedMeta = (): Record<string, SeedMeta> => getState<Record<string, SeedMeta>>(DREAM_EDITOR_SEED_KEY, {})
/** Remember that the player deleted a seeded default, so a version bump never
 *  resurrects it. */
const recordRemovedSeed = (seedId: string): void => {
  if (!sceneKey) return
  const all = readSeedMeta()
  const meta = all[sceneKey] ?? { v: sceneDefaults.get(sceneKey)?.version ?? 0, removed: [] }
  if (!meta.removed.includes(seedId)) meta.removed.push(seedId)
  setState(DREAM_EDITOR_SEED_KEY, { ...all, [sceneKey]: meta })
}

/** Write the current scene's placements into the persisted save blob. */
const savePlacements = (): void => {
  if (!sceneKey) return
  const all = getState<Record<string, Placement[]>>(DREAM_EDITOR_KEY, {})
  setState(DREAM_EDITOR_KEY, { ...all, [sceneKey]: placed.map((p) => p.desc) })
}
let mouseInstalled = false

// Ctrl+LeftClick = drop a held object / grab the aimed one / place from the
// palette · Shift+LeftClick = remove the aimed object. A CAPTURE-phase listener
// + stopImmediatePropagation keeps the click from also triggering a weapon swing
// (combat's own window mousedown listener).
const onEditorMouseDown = (e: MouseEvent): void => {
  if (!editorMode.value || e.button !== 0 || !engineRef) return
  if (e.ctrlKey) {
    e.preventDefault(); e.stopImmediatePropagation()
    if (held) { dropHeld(); return }
    // if aiming at an existing movable object, PICK IT UP; else place from palette
    const fid = engineRef.focusedId()
    if (fid && grabFocused(fid)) return
    placeSelected()
  } else if (e.shiftKey) {
    const fid = engineRef.focusedId()
    if (fid && isPlaced(fid)) { e.preventDefault(); e.stopImmediatePropagation(); removePlaced(fid) }
  }
}

// mousewheel rotates the placement preview by 1° per notch (in editor mode)
const onEditorWheel = (e: WheelEvent): void => {
  if (!editorMode.value || !editorSelected.value) return
  e.preventDefault(); e.stopImmediatePropagation()
  rotatePreview(e.deltaY > 0 ? -1 : 1)
}

// ── translucent GREEN ghost preview of the selected object at the crosshair ──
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
/** The crosshair point projected onto the PLAYER'S CURRENT FLOOR (not the ground
 *  plane), plus that floor's height. This is the key to floor-aware editing: on
 *  the guild mezzanine you aim at the balcony floor, so the drop lands upstairs
 *  at y≈3.9 instead of collapsing to the ground far below. */
const aimOnFloor = (): { x: number; z: number; y: number } => {
  const feet = engineRef!.player.y
  const pt = engineRef!.groundAimPoint(9, feet) // project onto the floor plane, not y=0
  const y = surfaceHeightAt(engineRef!.getWorld().surfaces, pt.x, pt.z, feet + 0.3)
  return { x: pt.x, z: pt.z, y }
}

/** Per-frame: keep the ghost (or a picked-up object) at the crosshair. */
export const tickEditorPreview = (): void => {
  if (!engineRef || !editorMode.value) { if (previewNode) removePreview(); return }
  // a picked-up object follows the crosshair until dropped — no palette ghost then
  if (held) {
    if (previewNode) removePreview()
    // float the carried object at the player's own floor so the move previews
    // where it will actually land (matches dropHeld's y).
    const a = aimOnFloor()
    held.node.position.set(a.x, a.y, a.z)
    held.node.rotation.y = editorRotation.value
    return
  }
  if (!editorSelected.value) { if (previewNode) removePreview(); return }
  if (previewFor !== editorSelected.value) buildPreview(editorSelected.value)
  if (previewNode) {
    const a = aimOnFloor()
    previewNode.position.set(a.x, a.y + 0.03, a.z)
    previewNode.rotation.y = editorRotation.value
  }
}

// ── pick up / move / drop / delete a placed object ──
/** The object currently picked up and following the crosshair (or null). */
let held: Placed | null = null
export const isHolding = (): boolean => held !== null

/** Only furniture on (roughly) the SAME floor as the player may be grabbed or
 *  removed — otherwise you could snag a mezzanine table from the ground floor,
 *  where it would collapse to y=0 on drop. Compares the stored floor height to
 *  the player's feet (~1.2 m tolerance covers standing on a table-top). */
const onPlayerFloor = (p: Placed): boolean =>
  !engineRef || Math.abs((p.desc.y ?? 0) - engineRef.player.y) < 1.2

/** Detach a placed object into the "held" state: its node keeps rendering but
 *  follows the crosshair; its colliders/surfaces/interactable are removed until
 *  it is dropped again. Returns true if the id was a movable placement. */
export const grabFocused = (id: string): boolean => {
  if (held || !engineRef) return false
  const idx = placed.findIndex((p) => p.id === id)
  if (idx < 0) return false
  const p = placed[idx]!
  if (!onPlayerFloor(p)) return false // don't grab furniture on another floor
  const world = engineRef.getWorld()
  for (const c of p.colliders) { const ci = world.colliders.indexOf(c); if (ci >= 0) world.colliders.splice(ci, 1) }
  if (world.surfaces) for (const s of p.surfaces) { const si = world.surfaces.indexOf(s); if (si >= 0) world.surfaces.splice(si, 1) }
  unregisterInteractable(p.id)
  placed.splice(idx, 1)
  held = p
  editorRotation.value = p.desc.rot // resume editing at its current facing
  return true
}

/** Drop the held object at the crosshair (rebuilds colliders + interactable at
 *  the new transform) and persist. Returns its name. */
export const dropHeld = (): string | null => {
  if (!held || !engineRef) return null
  // land on the floor the PLAYER stands on (aim projected onto that floor, then
  // its walk-surface height) — mezzanine ⇒ ~3.9, else ground 0. This is what
  // makes a move auto-adjust to the player's y level.
  const a = aimOnFloor()
  const desc: Placement = { ...held.desc, x: a.x, z: a.z, rot: editorRotation.value, y: a.y }
  engineRef.getWorld().group.remove(held.node)
  held = null
  const name = spawnPlacement(desc)
  if (name) savePlacements()
  return name
}

/** Discard the held object entirely (tombstoning it if it was a seeded default). */
export const deleteHeld = (): boolean => {
  if (!held || !engineRef) return false
  engineRef.getWorld().group.remove(held.node)
  if (held.desc.seedId) recordRemovedSeed(held.desc.seedId)
  held = null
  savePlacements()
  return true
}

export const bindEditor = (engine: DreamEngine, key: string): void => {
  engineRef = engine
  sceneKey = key
  if (!mouseInstalled) {
    window.addEventListener('mousedown', onEditorMouseDown, { capture: true })
    window.addEventListener('wheel', onEditorWheel, { capture: true, passive: false })
    mouseInstalled = true
  }
}

/** Build one placement from its descriptor (shared by live placing + restore).
 *  Rebuilds the mesh from the CURRENT prop definition. Returns its name. */
const spawnPlacement = (desc: Placement): string | null => {
  if (!engineRef) return null
  const prop = ALL_G2_PROPS.find((p) => p.id === desc.propId)
  if (!prop) return null
  const world = engineRef.getWorld()
  const node = prop.build()
  node.position.set(desc.x, desc.y ?? 0, desc.z) // desc.y elevates onto an upper floor (guild mezzanine)
  node.rotation.y = desc.rot
  node.userData.g2name = prop.id
  world.group.add(node)
  const id = `edit-${++seq}`
  const r = Math.max(0.4, prop.footprint)
  const addedColliders: Aabb[] = []
  const addedSurfaces: WalkSurface[] = []
  if (prop.structural && prop.parts) {
    // stairs/platforms: contribute walk-surfaces + height-aware colliders (NO
    // blocking footprint, or you couldn't walk onto them)
    if (!world.surfaces) world.surfaces = []
    const parts = prop.parts(desc.x, desc.z, desc.rot)
    for (const s of parts.surfaces) { world.surfaces.push(s); addedSurfaces.push(s) }
    for (const c of parts.colliders) { world.colliders.push(c); addedColliders.push(c) }
  } else if (desc.solid !== false && PROP_COLLIDERS[desc.propId]) {
    // a rigid prop: block the player with a height-aware collider sized to the
    // real body, and (for tables/counters/crates) a walk-surface on top so you
    // can jump onto it. Half-extents rotate with the placement (props snap to
    // 90°, so a quarter-turn swaps width↔depth).
    const cd = PROP_COLLIDERS[desc.propId]!
    const c = Math.abs(Math.cos(desc.rot)), s = Math.abs(Math.sin(desc.rot))
    const ew = cd.hw * c + cd.hd * s, ed = cd.hd * c + cd.hw * s
    const y0 = desc.y ?? 0
    const collider: Aabb = { x0: desc.x - ew, z0: desc.z - ed, x1: desc.x + ew, z1: desc.z + ed, y0, y1: y0 + cd.h }
    world.colliders.push(collider); addedColliders.push(collider)
    if (cd.walk) {
      if (!world.surfaces) world.surfaces = []
      const surf: WalkSurface = { x0: desc.x - ew, z0: desc.z - ed, x1: desc.x + ew, z1: desc.z + ed, yAt0: y0 + cd.h, yAt1: y0 + cd.h, axis: 'x' }
      world.surfaces.push(surf); addedSurfaces.push(surf)
    }
  } else if (desc.solid === true) {
    // an explicitly-solid prop with no tuned box: fall back to a square footprint
    const collider: Aabb = { x0: desc.x - r, z0: desc.z - r, x1: desc.x + r, z1: desc.z + r }
    world.colliders.push(collider); addedColliders.push(collider)
  }
  // a placed crafting station becomes FUNCTIONAL: outside editor mode its [E]
  // opens the CraftPanel scoped to its kind (the scene listens for `craft:open`,
  // exactly as the hard-built town stations open the panel directly). In editor
  // mode it stays a placement — the emit is gated so [E]/Ctrl+Click stay editing.
  const stationKind = STATION_PROP_KINDS[desc.propId]
  // a placed QUEST BOARD is functional the same way: outside editor mode its [E]
  // emits `guild:open` — the same event the guild receptionist's dialogue emits —
  // and the scene opens the GuildBoardPanel. Town only: the guild board panel and
  // its quests are town-scoped, so elsewhere (gauntlet) the board stays decor.
  const opensGuildBoard = desc.propId === 'noticeBoard' && sceneKey === 'world'
  registerInteractable({
    id, kind: 'prop', x: desc.x, z: desc.z, y: desc.y ?? 0, labelY: 1.0, radius: r + 1.8,
    focusName: () => prop.name,
    prompt: () => (editorMode.value
      ? 'Ctrl+Click move · Shift+Click / X remove'
      : (stationKind || opensGuildBoard ? `[E] ${prop.name}` : prop.usage)),
    onInteract: stationKind
      ? () => { if (!editorMode.value) gameEvents.emit('craft:open', { kind: stationKind }) }
      : opensGuildBoard
        ? () => { if (!editorMode.value) gameEvents.emit('guild:open', {}) }
        : undefined
  })
  placed.push({ id, node, colliders: addedColliders, surfaces: addedSurfaces, desc })
  return prop.name
}

/** Place the selected prop under the crosshair, on the floor the player stands
 *  on (so palette placing works on the mezzanine too). Returns its name. */
export const placeSelected = (): string | null => {
  if (!engineRef || !editorSelected.value) return null
  const a = aimOnFloor()
  const name = spawnPlacement({ propId: editorSelected.value, x: a.x, z: a.z, rot: editorRotation.value, y: a.y })
  if (name) savePlacements()
  return name
}

/** Rebuild every saved placement for the current scene (call on scene mount,
 *  after the world is built + `bindEditor`). Also seeds the scene's DEFAULT
 *  placements: on a version bump every seeded default is RE-APPLIED at its
 *  current default transform (so a layout change reaches existing saves),
 *  respecting the player's deletions. Player-placed (non-seeded) objects and
 *  the player's tombstones are preserved. */
export const restorePlacements = (): void => {
  if (!sceneKey) return
  const savedAll = getState<Record<string, Placement[]>>(DREAM_EDITOR_KEY, {})
  let list = savedAll[sceneKey] ? [...savedAll[sceneKey]!] : []
  const def = sceneDefaults.get(sceneKey)
  if (def) {
    const seedAll = readSeedMeta()
    const meta = seedAll[sceneKey] ?? { v: 0, removed: [] }
    if (meta.v !== def.version) {
      const removed = new Set(meta.removed)
      // drop ALL previously-seeded defaults (any with a seedId — including
      // ORPHANS whose id was renamed/removed between versions), then re-add the
      // current defaults at their positions. Player-placed objects (no seedId)
      // and the player's deletions (tombstones) are preserved.
      list = list.filter((p) => !p.seedId)
      for (const d of def.items) {
        if (!d.seedId || removed.has(d.seedId)) continue
        list.push({ ...d })
      }
      setState(DREAM_EDITOR_KEY, { ...savedAll, [sceneKey]: list })
      setState(DREAM_EDITOR_SEED_KEY, { ...seedAll, [sceneKey]: { v: def.version, removed: meta.removed } })
    }
  }
  for (const d of list) spawnPlacement(d)
}

/** Remove a placed object by its interactable id. */
export const removePlaced = (id: string): boolean => {
  const idx = placed.findIndex((p) => p.id === id)
  if (idx < 0) return false
  const p = placed[idx]!
  if (!onPlayerFloor(p)) return false // don't remove furniture on another floor
  const world = engineRef?.getWorld()
  if (world) {
    world.group.remove(p.node)
    for (const c of p.colliders) { const ci = world.colliders.indexOf(c); if (ci >= 0) world.colliders.splice(ci, 1) }
    if (world.surfaces) for (const s of p.surfaces) { const si = world.surfaces.indexOf(s); if (si >= 0) world.surfaces.splice(si, 1) }
  }
  unregisterInteractable(p.id)
  placed.splice(idx, 1)
  if (p.desc.seedId) recordRemovedSeed(p.desc.seedId) // don't resurrect on the next version bump
  savePlacements()
  return true
}

/** Is this interactable id a placed editor object (so [E] removes it)? */
export const isPlaced = (id: string): boolean => placed.some((p) => p.id === id)

// ═══ EXPORT — turn the live scene into shippable worldFurnishings.ts source ═══
//
// Editor edits land in the EDITING BROWSER'S localStorage (`dream_editor`), so
// they are invisible to every other player. The only thing every player loads is
// the SEEDED DEFAULTS (`WORLD_PLACEMENTS` + `WORLD_FURNISH_VERSION`). This
// exporter closes that gap: it prints the live scene back out as `p(...)` source
// to paste into src/dream/worldFurnishings.ts, so an in-game edit becomes a
// reviewable git diff and ships to everyone on the next build.

/** Rounding. Positions land on the centimetre (the raw floats carry the aim
 *  ray's noise, which is neither readable nor meaningful); angles keep 4 dp
 *  (~0.006°) because the wheel rotates in 1° notches. `+ 0` normalises −0 → 0. */
const r2 = (n: number): number => Math.round(n * 100) / 100 + 0
const r4 = (n: number): number => Math.round(n * 10000) / 10000 + 0
const TAU = Math.PI * 2
/** Wrap to (−π, π] so a prop turned all the way round prints as a cardinal
 *  (−HALF) instead of a bare 4.7124. */
const wrapAngle = (a: number): number => { const x = ((a % TAU) + TAU) % TAU; return x > Math.PI ? x - TAU : x }
/** worldFurnishings.ts' angle vocabulary: S = 0 (face +z), HALF = E = +π/2,
 *  N = π, −HALF = W. Anything else prints as raw radians. */
const ROT_NAMES: [number, string][] = [[0, 'S'], [Math.PI / 2, 'HALF'], [Math.PI, 'N'], [-Math.PI / 2, '-HALF']]
const rotLit = (rot: number): string => {
  const a = wrapAngle(rot)
  for (const [v, name] of ROT_NAMES) if (Math.abs(a - v) < 1e-4) return name
  return String(r4(a))
}
/** The guild hall's mezzanine height — mirrors `GUILD_MEZZ_Y` in
 *  worldFurnishings.ts, which is what its `pm()` helper bakes in. */
const MEZZ_Y = 3.9

/** One placement as a line of worldFurnishings.ts source. `p()` covers the
 *  ground floor and `pm()` the guild mezzanine; anything else (another storey —
 *  the mage tower's floors — or an explicit `solid` flag) has no helper, so it
 *  prints as a plain descriptor. */
export const placementLine = (pl: Placement): string => {
  const y = r2(pl.y ?? 0)
  const args = `'${pl.propId}', ${r2(pl.x)}, ${r2(pl.z)}, ${rotLit(pl.rot)}, '${pl.seedId}'`
  if (pl.solid === undefined) {
    if (y === 0) return `p(${args}),`
    if (y === MEZZ_Y) return `pm(${args}),`
  }
  const extra = `${y !== 0 ? `, y: ${y}` : ''}${pl.solid !== undefined ? `, solid: ${pl.solid}` : ''}`
  return `{ propId: '${pl.propId}', x: ${r2(pl.x)}, z: ${r2(pl.z)}, rot: ${rotLit(pl.rot)}, seedId: '${pl.seedId}'${extra} },`
}

/** Placements grouped by prop, each group headed by a `// bookshelf ×3` comment
 *  and ordered west→east so a group reads geographically. */
const groupLines = (list: Placement[], indent: string): string[] => {
  const byProp = new Map<string, Placement[]>()
  for (const pl of list) { const a = byProp.get(pl.propId) ?? []; a.push(pl); byProp.set(pl.propId, a) }
  const out: string[] = []
  for (const [propId, items] of [...byProp.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    items.sort((a, b) => a.x - b.x || a.z - b.z)
    out.push(`${indent}// ${propId} ×${items.length}`)
    for (const pl of items) out.push(indent + placementLine(pl))
  }
  return out
}

/** Prefix for every seedId this exporter mints. No shipped default uses it (they
 *  are prefixed per-area: tv- bk- mt- lamp- stall- sign- cart- …), so an export
 *  can never shadow a hand-authored id. */
const EXPORT_SEED_PREFIX = 'ed'
const slug = (s: string): string => s.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()

/** Every seedId already spoken for — across EVERY scene's defaults, every
 *  scene's saved placements, and every tombstone. Tombstones are included on
 *  purpose: a recycled id would be suppressed on load for any player still
 *  carrying `dream_editor_seed.removed` from the prop that used to own it. */
const takenSeedIds = (extra: Placement[] = []): Set<string> => {
  const taken = new Set<string>()
  const add = (id?: string): void => { if (id) taken.add(id) }
  for (const def of sceneDefaults.values()) for (const d of def.items) add(d.seedId)
  const saved = getState<Record<string, Placement[]>>(DREAM_EDITOR_KEY, {})
  for (const list of Object.values(saved)) for (const d of list ?? []) add(d.seedId)
  for (const meta of Object.values(readSeedMeta())) for (const id of meta?.removed ?? []) add(id)
  for (const d of extra) add(d.seedId)
  return taken
}

/** Give every player-placed prop (no seedId — that is exactly what distinguishes
 *  it from a seeded default) a stable, unique, readable id: `ed-<propId>-<n>`.
 *  MUTATES the descriptors, so the caller can persist them and a re-export mints
 *  the same ids. Minting order is sorted, not insertion order, so even a fresh
 *  mint over the same layout is reproducible. Returns how many were minted. */
export const mintSeedIds = (list: Placement[], taken: Set<string>): number => {
  const fresh = list.filter((pl) => !pl.seedId)
  fresh.sort((a, b) => a.propId.localeCompare(b.propId) || a.x - b.x || a.z - b.z)
  const counters = new Map<string, number>()
  for (const pl of fresh) {
    const base = `${EXPORT_SEED_PREFIX}-${slug(pl.propId)}`
    let i = (counters.get(base) ?? 0) + 1
    while (taken.has(`${base}-${i}`)) i++
    pl.seedId = `${base}-${i}`
    taken.add(pl.seedId)
    counters.set(base, i)
  }
  return fresh.length
}

export type ExportMode = 'delta' | 'all'
export interface SourceInput {
  scene: string
  /** The live scene's placements — every one already carrying a seedId. */
  live: Placement[]
  /** What `registerSceneDefaults` was given, i.e. what the source file says. */
  defaults: Placement[]
  version: number
  /** `dream_editor_seed[scene].removed` — the player's deletion tombstones. */
  removed: string[]
  mode: ExportMode
}
export interface ExportResult { text: string; minted: number; added: number; moved: number; deleted: number }

/** Do two placements describe the same prop at the same (rounded) transform? */
const sameTransform = (a: Placement, b: Placement): boolean =>
  a.propId === b.propId && r2(a.x) === r2(b.x) && r2(a.z) === r2(b.z) &&
  r2(a.y ?? 0) === r2(b.y ?? 0) && rotLit(a.rot) === rotLit(b.rot)

/** Diff the live scene against the shipped defaults and print the result as
 *  worldFurnishings.ts source. Pure — no engine, no storage — so the round trip
 *  is testable. */
export const buildPlacementSource = (o: SourceInput): ExportResult => {
  const defById = new Map(o.defaults.filter((d) => d.seedId).map((d) => [d.seedId!, d]))
  const liveIds = new Set(o.live.map((pl) => pl.seedId!))
  const added = o.live.filter((pl) => !defById.has(pl.seedId!))
  const moved = o.live.filter((pl) => { const d = defById.get(pl.seedId!); return d && !sameTransform(pl, d) })
  const tomb = new Set(o.removed)
  // A default missing from the live scene AND tombstoned = a deliberate deletion.
  const deleted = o.defaults.filter((d) => d.seedId && !liveIds.has(d.seedId) && tomb.has(d.seedId))
  // Missing but NOT tombstoned = this browser never seeded it (its saved seed
  // version already matched, so a source-side addition was never applied). That
  // is a stale save, not an edit — never report it as a deletion.
  const stale = o.defaults.filter((d) => d.seedId && !liveIds.has(d.seedId) && !tomb.has(d.seedId))
  const next = o.version + 1
  const L: string[] = []
  const stamp = new Date().toISOString().slice(0, 10)

  L.push(`// ═══ Level-editor export · scene "${o.scene}" · ${stamp} · ${o.mode.toUpperCase()} ═══`)
  L.push(`// Paste into src/dream/worldFurnishings.ts and bump the version:`)
  L.push(`//     export const WORLD_FURNISH_VERSION = ${next}   // was ${o.version}`)
  L.push(`// The bump is what makes existing players re-seed; without it nobody`)
  L.push(`// but a fresh save ever sees these changes.`)
  if (stale.length) {
    L.push(`//`)
    L.push(`// ⚠ ${stale.length} shipped default(s) are absent from this scene but NOT tombstoned —`)
    L.push(`//   this browser's seed version is stale, so its layout may not reflect the`)
    L.push(`//   current source. Bump the version + reload before trusting a full export.`)
    L.push(`//   ${stale.map((d) => d.seedId).join(' · ')}`)
  }
  L.push('')

  if (o.mode === 'all') {
    L.push(`// A FULL replacement for WORLD_PLACEMENTS' contents (${o.live.length} placements).`)
    L.push(`// NOTE: this flattens every DERIVED layout — the mage tower's tp() polar math,`)
    L.push(`// faceCenter(), the streetlamp cadence — into literal x/z, losing the reasoning`)
    L.push(`// those helpers encode. Prefer the DELTA export unless you really mean to`)
    L.push(`// replace the whole file. Deleted defaults are simply ABSENT below.`)
    L.push(`export const WORLD_PLACEMENTS: Placement[] = [`)
    L.push(...groupLines(o.live, '  '))
    L.push(`]`)
  } else {
    if (!added.length && !moved.length && !deleted.length) L.push(`// No differences from the shipped defaults — nothing to export.`)
    if (added.length) {
      L.push(`// ── ADDED · ${added.length} — paste into the matching group in worldFurnishings.ts ──`)
      L.push(...groupLines(added, '  '))
      L.push('')
    }
    if (moved.length) {
      L.push(`// ── MOVED · ${moved.length} — REPLACE the existing line with the same seedId ──`)
      L.push(...groupLines(moved, '  '))
      L.push('')
    }
    if (deleted.length) {
      // The shipped source is the single source of truth; a tombstone only hides
      // a prop from the ONE player who deleted it. So a deletion must be spelled
      // as "delete the source line", and the id must then never be reused.
      L.push(`// ── DELETED · ${deleted.length} — DELETE these lines from worldFurnishings.ts ──`)
      L.push(`//    (they are tombstoned in this browser only; every other player still has`)
      L.push(`//     them. Do NOT reuse these seedIds for anything else — this editor's`)
      L.push(`//     tombstone would suppress the new prop.)`)
      for (const d of deleted) L.push(`  // ${placementLine(d)}`)
      L.push('')
    }
  }
  return { text: L.join('\n'), minted: 0, added: added.length, moved: moved.length, deleted: deleted.length }
}

const copyToClipboard = async (text: string): Promise<boolean> => {
  try { await navigator.clipboard.writeText(text); return true } catch { /* not focused / denied */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch { return false }
}

/** Export the CURRENT scene as worldFurnishings.ts source: mints seedIds for the
 *  player-placed props, writes them back into `dream_editor` (so the ids are
 *  stable across re-exports AND so the exporting browser does not end up with a
 *  duplicate of every new prop once the version bump re-seeds them — a
 *  seedId-less placement survives the re-seed, a seeded one is replaced), then
 *  builds the source and logs it. */
export const exportScenePlacements = (mode: ExportMode = 'delta'): ExportResult => {
  const def = sceneDefaults.get(sceneKey)
  const live = placed.map((pl) => pl.desc)
  if (held) console.warn('[editor] you are HOLDING an object — it is not in the export. Drop it (Ctrl+Click / G) and export again.')
  const minted = mintSeedIds(live, takenSeedIds(live))
  if (minted) savePlacements()
  const res = buildPlacementSource({
    scene: sceneKey,
    live,
    defaults: def?.items ?? [],
    version: def?.version ?? 0,
    removed: readSeedMeta()[sceneKey]?.removed ?? [],
    mode
  })
  res.minted = minted
  console.log(res.text)
  return res
}

/** Panel action: export + copy to the clipboard. Returns a short status line. */
export const exportScenePlacementsToClipboard = async (mode: ExportMode = 'delta'): Promise<string> => {
  const r = exportScenePlacements(mode)
  const ok = await copyToClipboard(r.text)
  const counts = mode === 'all' ? `${r.added + r.moved} lines` : `+${r.added} ~${r.moved} −${r.deleted}`
  return `${ok ? 'Copied' : 'In console (copy failed)'} · ${counts}${r.minted ? ` · ${r.minted} id(s) minted` : ''}`
}

export const clearEditor = (): void => {
  removePreview()
  if (held) { engineRef?.getWorld().group.remove(held.node); held = null }
  placed = []; engineRef = null; editorMode.value = false
  if (mouseInstalled) {
    window.removeEventListener('mousedown', onEditorMouseDown, { capture: true })
    window.removeEventListener('wheel', onEditorWheel, { capture: true } as EventListenerOptions)
    mouseInstalled = false
  }
}
