import { ref } from 'vue'
import * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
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
  handCart: { hw: 0.7, hd: 1.1, h: 0.86, walk: true }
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
  registerInteractable({
    id, kind: 'prop', x: desc.x, z: desc.z, y: desc.y ?? 0, labelY: 1.0, radius: r + 1.8,
    focusName: () => prop.name,
    prompt: () => (editorMode.value ? 'Ctrl+Click move · Shift+Click / X remove' : prop.usage)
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
