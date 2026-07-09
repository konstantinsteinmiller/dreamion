import { ref } from 'vue'
import * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { G2Prop } from '@/dream/g2props/kit'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_EDITOR_KEY } from '@/keys'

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
/** Persisted placement DESCRIPTOR — just the prop id + transform. Placements
 *  rebuild from the live `prop.build()` on load, so they are references: edit
 *  a prop and every placed copy shows the new visual. */
interface Placement { propId: string; x: number; z: number; rot: number }
interface Placed { id: string; node: THREE.Object3D; collider: Aabb; desc: Placement }
let placed: Placed[] = []
let seq = 0
let engineRef: DreamEngine | null = null
let sceneKey = '' // which world these placements belong to ('world' | 'gauntlet' | …)

/** Write the current scene's placements into the persisted save blob. */
const savePlacements = (): void => {
  if (!sceneKey) return
  const all = getState<Record<string, Placement[]>>(DREAM_EDITOR_KEY, {})
  setState(DREAM_EDITOR_KEY, { ...all, [sceneKey]: placed.map((p) => p.desc) })
}
let mouseInstalled = false

// Ctrl+LeftClick = place at crosshair · Shift+LeftClick = remove the aimed
// object. A CAPTURE-phase listener + stopImmediatePropagation keeps the click
// from also triggering a weapon swing (combat's own window mousedown listener).
const onEditorMouseDown = (e: MouseEvent): void => {
  if (!editorMode.value || e.button !== 0 || !engineRef) return
  if (e.ctrlKey) {
    e.preventDefault(); e.stopImmediatePropagation()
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
/** Per-frame: keep the ghost at the crosshair, at the current rotation. */
export const tickEditorPreview = (): void => {
  if (!engineRef || !editorMode.value || !editorSelected.value) { if (previewNode) removePreview(); return }
  if (previewFor !== editorSelected.value) buildPreview(editorSelected.value)
  if (previewNode) {
    const pt = engineRef.groundAimPoint(9)
    previewNode.position.set(pt.x, 0.03, pt.z)
    previewNode.rotation.y = editorRotation.value
  }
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
  node.position.set(desc.x, 0, desc.z)
  node.rotation.y = desc.rot
  node.userData.g2name = prop.id
  world.group.add(node)
  const id = `edit-${++seq}`
  const r = Math.max(0.4, prop.footprint)
  const collider: Aabb = { x0: desc.x - r, z0: desc.z - r, x1: desc.x + r, z1: desc.z + r }
  world.colliders.push(collider)
  registerInteractable({
    id, kind: 'prop', x: desc.x, z: desc.z, labelY: 1.0, radius: r + 1.8,
    focusName: () => prop.name,
    prompt: () => (editorMode.value ? 'Shift+Click to remove' : prop.usage)
  })
  placed.push({ id, node, collider, desc })
  return prop.name
}

/** Place the selected prop on the ground under the crosshair. Returns its name. */
export const placeSelected = (): string | null => {
  if (!engineRef || !editorSelected.value) return null
  const pt = engineRef.groundAimPoint(9)
  const name = spawnPlacement({ propId: editorSelected.value, x: pt.x, z: pt.z, rot: editorRotation.value })
  if (name) savePlacements()
  return name
}

/** Rebuild every saved placement for the current scene (call on scene mount,
 *  after the world is built + `bindEditor`). */
export const restorePlacements = (): void => {
  if (!sceneKey) return
  const list = getState<Record<string, Placement[]>>(DREAM_EDITOR_KEY, {})[sceneKey] ?? []
  for (const d of list) spawnPlacement(d)
}

/** Remove a placed object by its interactable id. */
export const removePlaced = (id: string): boolean => {
  const idx = placed.findIndex((p) => p.id === id)
  if (idx < 0) return false
  const p = placed[idx]!
  const world = engineRef?.getWorld()
  if (world) {
    world.group.remove(p.node)
    const ci = world.colliders.indexOf(p.collider)
    if (ci >= 0) world.colliders.splice(ci, 1)
  }
  unregisterInteractable(p.id)
  placed.splice(idx, 1)
  savePlacements()
  return true
}

/** Is this interactable id a placed editor object (so [E] removes it)? */
export const isPlaced = (id: string): boolean => placed.some((p) => p.id === id)

export const clearEditor = (): void => {
  removePreview()
  placed = []; engineRef = null; editorMode.value = false
  if (mouseInstalled) {
    window.removeEventListener('mousedown', onEditorMouseDown, { capture: true })
    window.removeEventListener('wheel', onEditorWheel, { capture: true } as EventListenerOptions)
    mouseInstalled = false
  }
}
