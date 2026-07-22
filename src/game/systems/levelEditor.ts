import { ref } from 'vue'
import * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { gameEvents } from '@/game/events'
import type { StationKind } from '@/game/data/recipes'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { G2Prop, PropDoorSpec } from '@/dream/g2props/kit'
import type { WalkSurface } from '@/dream/worldKit'
import { surfaceHeightAt } from '@/dream/worldKit'
import { tweenRotY } from '@/dream/tween'
import { clockHour } from '@/game/clock'
import { isDoorLocked } from '@/game/systems/doorLocks'
import { countOf, type InvEntry } from '@/game/systems/inventory'
import { chestMobsiId, defineMobsi, setChestContents } from '@/game/systems/mobsi'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_EDITOR_KEY, DREAM_EDITOR_SEED_KEY, DREAM_EDITOR_CONTAINERS_KEY } from '@/keys'

/**
 * In-game LEVEL EDITOR — toggled by TYPING the code word "copoc". While on, a
 * palette of every registered object is shown; the player selects one and
 * places copies where they look (place key), or focuses a placed object and
 * removes it. Everything in the g2props registry is placeable.
 */

// Editor mode is PERSISTED in localStorage (not the cloud save blob — like the
// `cheat` flag, an owner-only dev toggle must never sync to players), so a
// window reload keeps the editor open instead of dropping you back into play.
const EDITOR_MODE_KEY = 'dream_editor_mode'
const readEditorMode = (): boolean => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(EDITOR_MODE_KEY) === 'true' } catch { return false }
}
export const editorMode = ref(readEditorMode())
const persistEditorMode = (): void => {
  try { localStorage.setItem(EDITOR_MODE_KEY, editorMode.value ? 'true' : 'false') } catch { /* private mode / no storage */ }
}
export const editorSelected = ref<string>('')
/** Placement yaw (radians) shown by the ghost preview + applied on place. */
export const editorRotation = ref(0)

/** The full palette — every reinterpreted Gothic-2 object we have. */
export const editorCatalog = (): G2Prop[] => ALL_G2_PROPS

/** Rotate the placement preview: +/- degrees (mousewheel = 1°, Q/E = 90°). */
export const rotatePreview = (deg: number): void => { editorRotation.value += (deg * Math.PI) / 180 }

// ── code-word listener ("copoc") — NOT "cmonc": that held an 'm', and pressing
//    M anywhere opens the map, so the sequence could never be typed in-scene ──
const CODE = 'copoc'
let buffer = ''
let installed = false
let onToggle: ((on: boolean) => void) | null = null
const onKey = (e: KeyboardEvent): void => {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
  const tgt = e.target as HTMLElement | null
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return
  buffer = (buffer + e.key.toLowerCase()).slice(-CODE.length)
  if (buffer === CODE) { editorMode.value = !editorMode.value; persistEditorMode(); buffer = ''; onToggle?.(editorMode.value) }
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
export interface Placement { propId: string; x: number; z: number; rot: number; seedId?: string; solid?: boolean; y?: number; bookId?: string; loot?: InvEntry[] }

/** A placement is an openable CHEST when its prop sits in the `storage`
 *  category (chest, dresser). One test, both spawn paths + the R-fill editor. */
export const isChestProp = (propId: string): boolean =>
  ALL_G2_PROPS.find((p) => p.id === propId)?.category === 'storage'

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
  // a cooking hearth — the masonry body blocks (chimney above is thin, ignored)
  stove: { hw: 0.58, hd: 0.48, h: 1.1 },
  // the woodworking bench is a work surface like the counters above (jumpable).
  // Sized to the PLANK TOP (1.7 × 0.64): the leg-vice chop and its tommy bar
  // overhang the front lip and must not block, exactly as on `workbench`.
  woodworkBench: { hw: 0.87, hd: 0.34, h: 0.8, walk: true },
  scrollRack: { hw: 0.48, hd: 0.22, h: 1.85 },
  // the writing table is a work surface like the other benches (jumpable). Sized
  // to the desktop slab (1.34 × 0.72); the slanted lid + candle sit on top and
  // must not block. Height to the flat desktop (the slope overhangs upward).
  writingTable: { hw: 0.67, hd: 0.36, h: 0.78, walk: true },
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
  // rich-district landmarks. The two RICH HOUSES are `structural` now — real
  // enterable buildings whose walls/floors/doors come from their `parts()`
  // layout, so they have NO footprint box here. The castle keeps its blocker;
  // the fountain's rim is jumpable.
  castle: { hw: 22.3, hd: 19.3, h: 20 },
  fountainNoble: { hw: 2.45, hd: 2.45, h: 0.9, walk: true },
  lanternNoble: { hw: 0.24, hd: 0.24, h: 3.0 },
  nobleTorch: { hw: 0.24, hd: 0.24, h: 1.95 },
  woodenRowHouse: { hw: 2.7, hd: 1.9, h: 4.3 },
  // the arena challenge board (the arena itself is structural — parts() colliders)
  arenaPostsign: { hw: 1.0, hd: 0.15, h: 2.5 }
}

/** Editor-placed crafting-station props → the `StationKind` whose CraftPanel
 *  they open. These are exactly the `crafting`/`kitchen` category station props
 *  in `g2props/smithy.ts` + `arcane.ts` that back a recipe station. A placed
 *  prop in this map becomes a FUNCTIONAL station: outside editor mode its [E]
 *  emits `craft:open` and the scene opens the same panel the hard-built town
 *  `world.stations` use (see WorldScene / GauntletScene). Props absent here
 *  (bellows, smelter, ore heap…) stay decorative. */
export const STATION_PROP_KINDS: Record<string, StationKind> = {
  forge: 'forge',
  anvil: 'anvil',
  grindstone: 'grindstone',
  // the quenching trough backs the weapon chain's QUENCH step (glowing → blunt)
  quenchTrough: 'quench',
  alchemyBench: 'alchemy',
  cauldron: 'cauldron',
  stove: 'cauldron', // a placed hearth cooks the same recipes as a cauldron
  workbench: 'workbench',
  woodworkBench: 'woodwork',
  tanningRack: 'tanningRack',
  writingTable: 'scrollDesk',
  // the brass ORRERY is the RUNE SHRINE's body — the one 'decor'-category
  // showpiece that backs a station (rune recipes, data/recipes/runecraft.ts)
  orrery: 'runeShrine',
  // the CRYSTAL BALL backs the experimental SPELL-CREATION station: outside
  // editor mode its [E] emits `craft:open` kind 'spellCrystal' and the scene
  // opens the SpellCraftPanel (NOT the recipe CraftPanel) — see
  // systems/spellcraft.ts + components/game/SpellCraftPanel.vue.
  crystalBall: 'spellCrystal'
}
/** Runtime state of a placement's openable door (see `PropDoorSpec`). */
interface PlacedDoor { doorId: string; iid: string; spec: PropDoorSpec; setOpen: (o: boolean) => void }
interface Placed { id: string; node: THREE.Object3D; colliders: Aabb[]; surfaces: WalkSurface[]; desc: Placement; door?: PlacedDoor }
let placed: Placed[] = []

// ── placement DOORS ──────────────────────────────────────────────────────────
// A structural prop may declare an openable door (`parts().door`). It becomes a
// real interactable: [E] swings the hinge pivots and swaps the doorway collider
// in/out. In the town it joins the 22:00–08:00 night curfew (doorLocks.ts) —
// when locked, [E] emits `door:pick` and the scene runs the same lockpick
// minigame the hard-built town doors use, then calls `openPlacedDoor`.
const placedDoors = new Map<string, { setOpen: (o: boolean) => void }>()
/** Open a placement door by its stable door id (scene calls this after a
 *  successful lockpick). */
export const openPlacedDoor = (doorId: string): void => { placedDoors.get(doorId)?.setOpen(true) }

/** Scene-injected i18n strings for door prompts (falls back to English). */
let doorTexts: (() => { open: string; close: string; locked: string; pick: string; noPicks: string }) | null = null
export const setDoorTexts = (fn: typeof doorTexts): void => { doorTexts = fn }
const dTexts = (): { open: string; close: string; locked: string; pick: string; noPicks: string } =>
  doorTexts?.() ?? { open: 'Open', close: 'Close', locked: 'Locked', pick: 'Pick lock', noPicks: 'You need a lockpick.' }

/** "Never lock the player in": the player counts as inside when they stand
 *  nearer the placement's centre than the door is (the door sits on the
 *  perimeter, so this is a safe, shape-agnostic inside test). */
const playerInsidePlacement = (desc: Placement, spec: PropDoorSpec): boolean => {
  if (!engineRef) return false
  const p = engineRef.player
  return Math.hypot(p.x - desc.x, p.z - desc.z) < Math.hypot(spec.x - desc.x, spec.z - desc.z) - 0.4
}

/** Wire one placement door: find the hinge pivots in the built node, add the
 *  closed-door collider, register the interactable. */
const wireDoor = (placedId: string, node: THREE.Object3D, spec: PropDoorSpec, desc: Placement): PlacedDoor => {
  const world = engineRef!.getWorld()
  const hinges: Array<{ obj: THREE.Object3D; openRot: number }> = []
  node.traverse((o) => {
    const h = spec.hinges.find((s) => s.name === o.userData.doorHinge)
    if (h) hinges.push({ obj: o, openRot: h.openRot })
  })
  // stable id (seedId when seeded, else the rounded transform) — the night
  // lock's picked-set and the per-door lock pattern key off it
  const doorId = `pdoor-${desc.seedId ?? `${desc.propId}-${Math.round(desc.x * 10)}x${Math.round(desc.z * 10)}`}`
  let open = false
  world.colliders.push(spec.aabb) // starts closed
  const setOpen = (o: boolean): void => {
    if (o === open) return
    open = o
    for (const h of hinges) tweenRotY(h.obj, o ? h.openRot : 0)
    const idx = world.colliders.indexOf(spec.aabb)
    if (o && idx >= 0) world.colliders.splice(idx, 1)
    else if (!o && idx < 0) world.colliders.push(spec.aabb)
  }
  const locked = (): boolean =>
    !open && spec.lockable === true && sceneKey === 'world' &&
    isDoorLocked(clockHour.value, doorId, spec.label) && !playerInsidePlacement(desc, spec)
  const iid = `${placedId}-door`
  registerInteractable({
    id: iid, kind: 'prop', x: spec.x, z: spec.z, y: desc.y ?? 0, labelY: 2.3, radius: 3.2,
    focusName: () => spec.label,
    prompt: () => {
      if (locked()) return countOf('itmi_lockpick') > 0 ? `[E] ${dTexts().pick}` : dTexts().locked
      return `[E] ${open ? dTexts().close : dTexts().open}`
    },
    onInteract: () => {
      if (locked()) {
        if (countOf('itmi_lockpick') < 1) { gameEvents.emit('toast', { text: dTexts().noPicks }); return }
        gameEvents.emit('door:pick', { id: doorId })
        return
      }
      setOpen(!open)
    }
  })
  placedDoors.set(doorId, { setOpen })
  return { doorId, iid, spec, setOpen }
}

/** Undo everything `wireDoor` added (shared by grab / remove / clear). */
const unwireDoor = (door: PlacedDoor | undefined): void => {
  if (!door) return
  unregisterInteractable(door.iid)
  placedDoors.delete(door.doorId)
  const world = engineRef?.getWorld()
  if (world) {
    const idx = world.colliders.indexOf(door.spec.aabb)
    if (idx >= 0) world.colliders.splice(idx, 1)
  }
}

/** Prop ids the housing system owns — a `houseSign` delegates its focus label +
 *  [E] action to the scene (like the quest board), and the houses are what the
 *  sign resolves ownership against. */
export const HOUSE_PROP_IDS = ['houseSmall', 'houseMiddle', 'houseVilla']

/** The scene injects the localized "sleep" verb for placed beds (mirrors
 *  `setDoorTexts`); falls back to English. */
let bedText: (() => string) | null = null
export const setBedText = (fn: typeof bedText): void => { bedText = fn }

/** The scene injects the localized "open" verb for placed chests. */
let chestText: (() => string) | null = null
export const setChestText = (fn: typeof chestText): void => { chestText = fn }

/** The scene injects the localized [E]-verb for a placed crafting station's
 *  kind (mirrors `setBedText`); `null`/no injection falls back to the prop's
 *  English name. Currently only 'runeShrine' overrides ("[E] Create rune"). */
let stationText: ((kind: StationKind) => string | null) | null = null
export const setStationText = (fn: typeof stationText): void => { stationText = fn }

/** For the R-fill editor: the focused placement's chest info, or null when the
 *  focus is not a placed chest. `id` is the interactable placement id (edit-N);
 *  `loot` is its AUTHORED contents (persisted on the descriptor + exported to
 *  code). Mirrors `placedLectern`. */
export const placedChest = (id: string): { propId: string; loot: InvEntry[] } | null => {
  const p = placed.find((q) => q.id === id)
  return p && isChestProp(p.desc.propId) ? { propId: p.desc.propId, loot: p.desc.loot ?? [] } : null
}

/** Set a placed chest's AUTHORED contents (LevelEditor R-fill). Writes the
 *  descriptor (persists to `dream_editor` + rides `Save to code`) AND resets the
 *  chest's runtime mobsi so the change shows at once. `null`/empty clears it. */
export const setChestLoot = (id: string, loot: InvEntry[] | null): boolean => {
  const p = placed.find((q) => q.id === id)
  if (!p || !isChestProp(p.desc.propId)) return false
  const clean = (loot ?? []).filter((e) => e.count > 0).map((e) => ({ id: e.id, count: e.count }))
  if (clean.length) p.desc.loot = clean
  else delete p.desc.loot
  savePlacements()
  setChestContents(chestMobsiId(p.desc.propId, p.desc.x, p.desc.z), clean)
  return true
}

// ── HARD-BUILT world container loot ─────────────────────────────────────────
// Crates/barrels/chests baked into the scene (`world.containers`) are NOT
// placements, so their editor-set contents can't ride the placement descriptor.
// They live in a parallel per-scene map: a shipped BASE (from the committed
// override JSON, registered by the scene) plus the LIVE session edits (persisted
// in `dream_editor_containers`). `buildSceneOverride` emits base∪live so "Save to
// code" ships filled world containers to everyone, idempotently.
const containerLootBase = new Map<string, Record<string, InvEntry[]>>()
/** The scene registers the committed (shipped) container-loot map for its key. */
export const registerContainerLootBase = (scene: string, map: Record<string, InvEntry[]>): void => {
  containerLootBase.set(scene, map ?? {})
}
const liveContainerLoot = (): Record<string, Record<string, InvEntry[]>> =>
  getState<Record<string, Record<string, InvEntry[]>>>(DREAM_EDITOR_CONTAINERS_KEY, {}) ?? {}

/** Effective editor contents for a hard-built container id in the CURRENT scene:
 *  the live session edit wins over the shipped base. `undefined` = no override,
 *  so the scene keeps the container's own `rollLoot`. */
export const containerLootFor = (id: string): InvEntry[] | undefined => {
  if (!sceneKey) return undefined
  const live = liveContainerLoot()[sceneKey]
  if (live && id in live) return live[id]
  return containerLootBase.get(sceneKey)?.[id]
}

/** Set a hard-built container's contents (LevelEditor R-fill). Persists the live
 *  session edit AND resets the container's runtime mobsi so the change shows at
 *  once. The container id IS its mobsi id. */
export const setContainerLoot = (id: string, loot: InvEntry[] | null): boolean => {
  if (!sceneKey) return false
  const clean = (loot ?? []).filter((e) => e.count > 0).map((e) => ({ id: e.id, count: e.count }))
  const all = liveContainerLoot()
  const scene = { ...(all[sceneKey] ?? {}) }
  scene[id] = clean // an empty array is a real override → an emptied container
  setState(DREAM_EDITOR_CONTAINERS_KEY, { ...all, [sceneKey]: scene })
  setChestContents(id, clean)
  return true
}

/** The merged (base ∪ live) container-loot map for the current scene, for export. */
const sceneContainerLoot = (): Record<string, InvEntry[]> => {
  if (!sceneKey) return {}
  return { ...(containerLootBase.get(sceneKey) ?? {}), ...(liveContainerLoot()[sceneKey] ?? {}) }
}

/** The scene may inject an i18n-aware label/prompt for a placed `houseSign` (it
 *  reads live ownership + price). When set, a placed sign shows this instead of
 *  the bare prop name, and its [E] (outside editor mode) emits `house:sign`. */
let houseSignResolver: ((x: number, z: number) => { name: string; prompt: string }) | null = null
export const setHouseSignResolver = (fn: ((x: number, z: number) => { name: string; prompt: string }) | null): void => { houseSignResolver = fn }

// ── readable BOOKSTANDS ────────────────────────────────────────────────────────
/** seedId → bookId for lecterns DESIGNATED as readable bookstands. A placed
 *  lectern whose seedId is registered here becomes FUNCTIONAL: outside editor
 *  mode its [E] emits `book:open` with the bound book and the scene opens the
 *  parchment reader (BookOverlay) — the SAME event an inventory book fires, so
 *  the one-time first-read XP is awarded identically. Only DESIGNATED bookstands
 *  are readable: a plain/decorative lectern (the mage tower's) and any
 *  player-placed lectern are absent from the map and stay pure decor. Registered
 *  by the scene's furnishings module (worldFurnishings.ts) at import time, before
 *  restorePlacements() spawns anything. */
const readableLecterns = new Map<string, string>()
export const registerBookStand = (seedId: string, bookId: string): void => { readableLecterns.set(seedId, bookId) }

/** Scene-injected i18n resolver for a bookstand's focus label (the book's TITLE)
 *  and its [E] read prompt (mirrors `setDoorTexts`). Falls back to English. */
let bookStandTexts: ((bookId: string) => { title: string; prompt: string }) | null = null
export const setBookStandTexts = (fn: typeof bookStandTexts): void => { bookStandTexts = fn }

/** If the interactable `id` is a placed LECTERN, return its current book binding
 *  (`bookId` undefined = decorative); else null. Lets the scene show the R
 *  book-picker only when the crosshair is on a lectern. */
export const placedLectern = (id: string): { bookId: string | undefined } | null => {
  const p = placed.find((pp) => pp.id === id)
  return p && p.desc.propId === 'lectern' ? { bookId: p.desc.bookId } : null
}

/** Bind (or clear, with null) the book a placed lectern reads. Mutates the live
 *  descriptor — the interactable reads it via boundBook() so the change is
 *  immediate — and persists. `Save to code` then carries `bookId` to every
 *  browser. Returns false if `id` isn't a placed lectern. */
export const assignBookToPlacement = (id: string, bookId: string | null): boolean => {
  const p = placed.find((pp) => pp.id === id)
  if (!p || p.desc.propId !== 'lectern') return false
  if (bookId) p.desc.bookId = bookId
  else delete p.desc.bookId
  savePlacements()
  return true
}

/** Read-only snapshot of the live placements (id + descriptor transform) — the
 *  housing system scans this for placed houses + signs. */
export const placedProps = (): Array<{ id: string; propId: string; x: number; z: number; rot: number; y: number }> =>
  placed.map((p) => ({ id: p.id, propId: p.desc.propId, x: p.desc.x, z: p.desc.z, rot: p.desc.rot, y: p.desc.y ?? 0 }))
let seq = 0
let engineRef: DreamEngine | null = null
let sceneKey = '' // which world these placements belong to ('world' | 'gauntlet' | …)

/** DEFAULT placements a scene seeds in (movable furniture that ships pre-placed).
 *  Keyed by scene; `version` lets us top up new defaults on later loads. */
const sceneDefaults = new Map<string, { version: number; items: Placement[] }>()
export const registerSceneDefaults = (key: string, version: number, items: Placement[]): void => {
  sceneDefaults.set(key, { version, items })
}

/** The PRISTINE hand-authored defaults for a scene — the base BEFORE any editor
 *  override is merged in. Set by the scene's furnishings module at import time
 *  (worldFurnishings.ts). The "Save to code" path diffs the live scene against
 *  THIS (not the already-merged `sceneDefaults`), so the override it writes is
 *  expressed against source and stays idempotent across re-persists — a moved or
 *  re-moved player prop can never silently drop out of the file. */
const sceneBases = new Map<string, Placement[]>()
export const setSceneBase = (key: string, base: Placement[]): void => { sceneBases.set(key, base) }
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
  unwireDoor(p.door)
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

/** A structural prop's `parts()` are authored in the prop's LOCAL ground frame
 *  (y=0). A placement dropped on an upper floor / the rich plateau (desc.y > 0)
 *  must lift every y-RANGED collider, walk surface and the door AABB with it —
 *  otherwise the interior floor stays at ~0, the closed-door blocker sinks
 *  BELOW the plateau (the door "opens" but never actually blocked), and the
 *  over-door header lands exactly at body height: an invisible wall in the
 *  OPEN doorway. Full-height colliders (no y0/y1) stay full-height. Mutates and
 *  returns `parts` (they are freshly built per call). Exported for unit tests. */
export const liftPartsY = <T extends { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec }>(parts: T, py: number): T => {
  if (!py) return parts
  for (const s of parts.surfaces) { s.yAt0 += py; s.yAt1 += py }
  for (const c of parts.colliders) {
    if (c.y0 !== undefined) c.y0 += py
    if (c.y1 !== undefined) c.y1 += py
  }
  const da = parts.door?.aabb
  if (da) {
    if (da.y0 !== undefined) da.y0 += py
    if (da.y1 !== undefined) da.y1 += py
  }
  return parts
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
  let door: PlacedDoor | undefined
  if (prop.structural && prop.parts) {
    // stairs/platforms/buildings: contribute walk-surfaces + height-aware
    // colliders (NO blocking footprint, or you couldn't walk onto/into them),
    // plus — for enterable buildings — an openable door
    if (!world.surfaces) world.surfaces = []
    const parts = liftPartsY(prop.parts(desc.x, desc.z, desc.rot), desc.y ?? 0)
    for (const s of parts.surfaces) { world.surfaces.push(s); addedSurfaces.push(s) }
    for (const c of parts.colliders) { world.colliders.push(c); addedColliders.push(c) }
    if (parts.door) door = wireDoor(id, node, parts.door, desc)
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
  // a placed FOR-SALE sign (town only) delegates its label + [E] to the housing
  // system: focus shows the live buy/sell status, and [E] outside editor mode
  // emits `house:sign` for the scene to open the purchase/furniture panel.
  const opensHouseSign = desc.propId === 'houseSign' && sceneKey === 'world'
  // a placed BED is universally sleepable: outside editor mode its [E] emits
  // `bed:sleep` and the scene opens the SleepOverlay (like the hard-built town
  // beds). Any prop in the `beds` category qualifies, in any scene that wires
  // the overlay.
  const opensBed = prop.category === 'beds'
  // a placed CHEST (storage category) is a real container: it registers a
  // position-stable mobsi seeded from its authored `desc.loot`, and outside
  // editor mode its [E] emits `chest:open` for the scene's ContainerPanel. In
  // editor mode, R fills it (handled by the scene via `placedChest`).
  const opensChest = isChestProp(desc.propId)
  if (opensChest) {
    defineMobsi({
      id: chestMobsiId(desc.propId, desc.x, desc.z),
      kind: 'chest',
      loot: (desc.loot ?? []).map((e) => ({ ...e }))
    })
  }
  // a placed lectern is a readable BOOKSTAND when it carries a bound bookId — set
  // per-placement in the EDITOR (aim at it + press R to pick a book; the binding
  // rides on the descriptor and persists), or, for a shipped default, via
  // `registerBookStand(seedId, …)`. Outside editor mode its [E] emits `book:open`
  // so the scene opens the reader, exactly like an inventory book (so the one-time
  // first-read XP is awarded identically). An UNBOUND lectern (the mage tower's, a
  // freshly placed one) stays pure decor. Read LIVE via boundBook() so an in-editor
  // R-assignment takes effect immediately, without respawning the prop.
  const isLectern = desc.propId === 'lectern'
  const boundBook = (): string | undefined =>
    isLectern ? (desc.bookId ?? (desc.seedId ? readableLecterns.get(desc.seedId) : undefined)) : undefined
  const bookLabel = (): { title: string; prompt: string } => {
    const b = boundBook()
    return (b && bookStandTexts?.(b)) || { title: prop.name, prompt: `[E] ${prop.name}` }
  }
  registerInteractable({
    id, kind: 'prop', x: desc.x, z: desc.z, y: desc.y ?? 0, labelY: 1.0, radius: r + 1.8,
    // an enterable building's own interactable is EDITOR-ONLY: its huge focus
    // radius would otherwise out-score the door at the threshold (score =
    // align·2 − dist/radius), so [E] could never reach the door. In editor
    // mode it comes back so grab/move/delete keep working on the whole house.
    enabled: door ? () => editorMode.value : undefined,
    focusName: () => (opensHouseSign && houseSignResolver
      ? houseSignResolver(desc.x, desc.z).name
      : boundBook() ? bookLabel().title : prop.name),
    prompt: () => (editorMode.value
      ? (isLectern ? 'Ctrl+Click move · Shift+Click / X remove · R book' : 'Ctrl+Click move · Shift+Click / X remove')
      : opensHouseSign && houseSignResolver
        ? houseSignResolver(desc.x, desc.z).prompt
        : boundBook()
          ? bookLabel().prompt
          : opensBed
            ? `[E] ${bedText?.() ?? 'Sleep'}`
            : opensChest
              ? `[E] ${chestText?.() ?? 'Open'}`
              : stationKind
                ? `[E] ${stationText?.(stationKind) ?? prop.name}`
                : (opensGuildBoard ? `[E] ${prop.name}` : prop.usage)),
    onInteract: stationKind
      ? () => { if (!editorMode.value) gameEvents.emit('craft:open', { kind: stationKind }) }
      : opensGuildBoard
        ? () => { if (!editorMode.value) gameEvents.emit('guild:open', {}) }
        : opensHouseSign
          ? () => { if (!editorMode.value) gameEvents.emit('house:sign', { x: desc.x, z: desc.z }) }
          : isLectern
            ? () => { const b = boundBook(); if (!editorMode.value && b) gameEvents.emit('book:open', { bookId: b }) }
            : opensBed
              ? () => { if (!editorMode.value) gameEvents.emit('bed:sleep', { id }) }
              : opensChest
                ? () => { if (!editorMode.value) gameEvents.emit('chest:open', { id: chestMobsiId(desc.propId, desc.x, desc.z) }) }
                : undefined
  })
  placed.push({ id, node, colliders: addedColliders, surfaces: addedSurfaces, desc, door })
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

/**
 * NON-DESTRUCTIVE version-bump reconciliation (pure, so it is unit-tested). A
 * version bump must NEVER reset the player's own edits — an earlier version reset
 * every seeded object to its default on bump, which silently wiped a whole
 * session of moved objects. So this ONLY:
 *   (a) DROPS ORPHANED seeds — a `seedId` no longer present in the defaults
 *       (a removed placeholder / renamed id) — which is what a cleanup bump uses
 *       to purge stale cached objects; and
 *   (b) ADDS genuinely-NEW defaults this save has never seen and hasn't
 *       tombstoned, at their default transform.
 * A seeded object still present in the defaults is kept AS-IS, so a moved/rotated
 * one keeps the player's transform. Player-placed objects (no seedId) are always
 * kept. (Dev layout changes to EXISTING objects reach fresh installs via the
 * exported defaults; they no longer stomp an existing save's hand edits.)
 */
export const reconcileSeeds = (saved: Placement[], defItems: Placement[], removed: Set<string>): Placement[] => {
  const defIds = new Set(defItems.filter((d) => d.seedId).map((d) => d.seedId!))
  const have = new Set(saved.filter((p) => p.seedId).map((p) => p.seedId!))
  const out = saved.filter((p) => !p.seedId || defIds.has(p.seedId))
  for (const d of defItems) {
    if (!d.seedId || removed.has(d.seedId) || have.has(d.seedId)) continue
    out.push({ ...d })
  }
  return out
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
      list = reconcileSeeds(list, def.items, new Set(meta.removed))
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
  unwireDoor(p.door)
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
  // the p()/pm() short forms can't carry solid/bookId/loot — a bound bookstand
  // or a filled chest falls through to the full descriptor so its binding /
  // contents survive the export.
  const hasLoot = !!(pl.loot && pl.loot.length)
  if (pl.solid === undefined && !pl.bookId && !hasLoot) {
    if (y === 0) return `p(${args}),`
    if (y === MEZZ_Y) return `pm(${args}),`
  }
  const lootLit = hasLoot
    ? `, loot: [${pl.loot!.map((e) => `{ id: '${e.id}', count: ${e.count} }`).join(', ')}]`
    : ''
  const extra = `${y !== 0 ? `, y: ${y}` : ''}${pl.solid !== undefined ? `, solid: ${pl.solid}` : ''}${pl.bookId ? `, bookId: '${pl.bookId}'` : ''}${lootLit}`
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
  r2(a.y ?? 0) === r2(b.y ?? 0) && rotLit(a.rot) === rotLit(b.rot) &&
  (a.bookId ?? '') === (b.bookId ?? '') // a re-bound bookstand counts as an edit

export interface PlacementDiff {
  /** Live props that are NOT shipped defaults (player-placed). */
  added: Placement[]
  /** Live props that ARE defaults but sit at a changed transform. */
  moved: Placement[]
  /** Defaults absent from the live scene AND tombstoned = a real deletion. */
  deleted: Placement[]
  /** Defaults absent but NOT tombstoned = a stale save, not an edit. */
  stale: Placement[]
}

/** Diff a live scene against a set of defaults. Pure — the single source of the
 *  added/moved/deleted classification shared by the clipboard export and the
 *  save-to-code override. */
export const diffPlacements = (live: Placement[], defaults: Placement[], removed: string[]): PlacementDiff => {
  const defById = new Map(defaults.filter((d) => d.seedId).map((d) => [d.seedId!, d]))
  const liveIds = new Set(live.map((pl) => pl.seedId!))
  const added = live.filter((pl) => !defById.has(pl.seedId!))
  const moved = live.filter((pl) => { const d = defById.get(pl.seedId!); return d && !sameTransform(pl, d) })
  const tomb = new Set(removed)
  const deleted = defaults.filter((d) => d.seedId && !liveIds.has(d.seedId) && tomb.has(d.seedId))
  const stale = defaults.filter((d) => d.seedId && !liveIds.has(d.seedId) && !tomb.has(d.seedId))
  return { added, moved, deleted, stale }
}

/** A scene's editor override, persisted to `data/world-placements.json` by the
 *  dev-only Vite endpoint and merged over the hand-authored defaults at load
 *  (see worldFurnishings.ts). Expressed against the PRISTINE base so it is
 *  idempotent: re-persisting the same scene reproduces the same file. */
export interface EditorPlacementOverride {
  /** Effective seed version — max()'d with the source's base version so a
   *  persist bumps every browser's re-seed. */
  version: number
  /** Player-placed props (not in the base), at their current transform. */
  added: Placement[]
  /** Base defaults the player moved — full descriptor, keyed by seedId. */
  moved: Placement[]
  /** seedIds of base defaults the player deleted. */
  removed: string[]
  /** Contents the editor set for HARD-BUILT world containers (crates/barrels/
   *  chests baked into the scene, keyed by their container id). Editor placements
   *  carry their own loot on the descriptor; this is only for the code-defined
   *  ones. Omitted when none were edited. */
  containerLoot?: Record<string, InvEntry[]>
}

/** Merge an editor override over a scene's PRISTINE base defaults. Pure, so the
 *  same list every browser seeds from is testable. Deletions drop the base line,
 *  moves replace it in place, additions append (deduped by seedId so a stale
 *  re-persist can't double a prop). */
export const applyPlacementOverride = (base: Placement[], ov?: EditorPlacementOverride | null): Placement[] => {
  if (!ov) return base
  const movedById = new Map(ov.moved.filter((m) => m.seedId).map((m) => [m.seedId!, m]))
  const removed = new Set(ov.removed)
  const out = base
    .filter((d) => !(d.seedId && removed.has(d.seedId)))
    .map((d) => (d.seedId && movedById.has(d.seedId) ? { ...d, ...movedById.get(d.seedId)! } : d))
  const have = new Set(out.map((d) => d.seedId).filter(Boolean) as string[])
  for (const a of ov.added) if (!a.seedId || !have.has(a.seedId)) out.push(a)
  return out
}

/** Diff the live scene against the shipped defaults and print the result as
 *  worldFurnishings.ts source. Pure — no engine, no storage — so the round trip
 *  is testable. */
export const buildPlacementSource = (o: SourceInput): ExportResult => {
  const { added, moved, deleted, stale } = diffPlacements(o.live, o.defaults, o.removed)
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

// ═══ SAVE TO CODE — write the live scene's edits straight into the repo ═══
//
// The clipboard export above still requires a human to paste + bump the version;
// if they don't, the edit lives only in the EDITING browser's localStorage and
// is invisible everywhere else (the "export doesn't work" trap). This path POSTs
// the edit to the dev-server endpoint, which writes `data/world-placements.json`
// and triggers a full reload — so the change lands in source and re-seeds in
// EVERY browser (and survives a dev-server restart). On a production build (no
// endpoint) the fetch fails and we fall back to the clipboard export.

/** The dev-only Vite endpoint that writes the override to the repo (mirrors the
 *  campaign editor's `/__maw/save-override`). Absent on production builds. */
const PERSIST_URL = '/__editor/save-placements'

/** Build the current scene's override: mint stable ids for player-placed props,
 *  then diff the live scene against the PRISTINE base (falling back to the
 *  registered defaults when no base was set) so the result is expressed against
 *  source and stays idempotent. Returns null if no scene is bound. */
export const buildSceneOverride = (): { scene: string; override: EditorPlacementOverride } | null => {
  if (!sceneKey) return null
  const def = sceneDefaults.get(sceneKey)
  const base = sceneBases.get(sceneKey) ?? def?.items ?? []
  const live = placed.map((pl) => pl.desc)
  const minted = mintSeedIds(live, takenSeedIds(live))
  if (minted) savePlacements()
  const removed = readSeedMeta()[sceneKey]?.removed ?? []
  const { added, moved, deleted } = diffPlacements(live, base, removed)
  const containerLoot = sceneContainerLoot()
  return {
    scene: sceneKey,
    // bump past the currently-registered version so every browser re-seeds
    override: {
      version: (def?.version ?? 0) + 1,
      added,
      moved,
      removed: deleted.map((d) => d.seedId!).filter(Boolean),
      ...(Object.keys(containerLoot).length ? { containerLoot } : {})
    }
  }
}

/** Panel action: PERSIST the scene's edits into the repo via the dev server, so
 *  they load in every browser — not just this one's localStorage. Falls back to
 *  the clipboard export when the endpoint is absent. Returns a status line. */
export const persistScenePlacements = async (): Promise<string> => {
  if (held) return 'Drop the held object (G) before saving to code.'
  const payload = buildSceneOverride()
  if (!payload) return 'No scene to save.'
  const { added, moved, removed } = payload.override
  try {
    const res = await fetch(PERSIST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    // the endpoint triggers a full page reload; this message flashes first
    return `Saved to code · +${added.length} ~${moved.length} −${removed.length} · reloading…`
  } catch {
    // no dev endpoint (production build / static host) — keep the clipboard path
    const fallback = await exportScenePlacementsToClipboard('delta')
    return `No dev server — copied to clipboard instead · ${fallback}`
  }
}

export const clearEditor = (): void => {
  removePreview()
  if (held) { engineRef?.getWorld().group.remove(held.node); held = null }
  for (const p of placed) unwireDoor(p.door) // drop door interactables + ids
  placedDoors.clear()
  placed = []; engineRef = null; editorMode.value = false
  if (mouseInstalled) {
    window.removeEventListener('mousedown', onEditorMouseDown, { capture: true })
    window.removeEventListener('wheel', onEditorWheel, { capture: true } as EventListenerOptions)
    mouseInstalled = false
  }
}
