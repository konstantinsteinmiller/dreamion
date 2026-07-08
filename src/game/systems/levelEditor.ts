import { ref } from 'vue'
import type * as THREE from 'three'
import type { DreamEngine } from '@/dream/engine'
import type { Aabb } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { G2Prop } from '@/dream/g2props/kit'

/**
 * In-game LEVEL EDITOR — toggled by TYPING the code word "cmonc". While on, a
 * palette of every registered object is shown; the player selects one and
 * places copies where they look (place key), or focuses a placed object and
 * removes it. Everything in the g2props registry is placeable.
 */

export const editorMode = ref(false)
export const editorSelected = ref<string>('')

/** The full palette — every reinterpreted Gothic-2 object we have. */
export const editorCatalog = (): G2Prop[] => ALL_G2_PROPS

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
interface Placed { id: string; node: THREE.Object3D; collider: Aabb }
let placed: Placed[] = []
let seq = 0
let engineRef: DreamEngine | null = null

export const bindEditor = (engine: DreamEngine): void => { engineRef = engine }

/** Place the selected prop on the ground under the crosshair. Returns its name. */
export const placeSelected = (): string | null => {
  if (!engineRef || !editorSelected.value) return null
  const prop = ALL_G2_PROPS.find((p) => p.id === editorSelected.value)
  if (!prop) return null
  const pt = engineRef.groundAimPoint(9)
  const world = engineRef.getWorld()
  const node = prop.build()
  node.position.set(pt.x, 0, pt.z)
  node.userData.g2name = prop.id
  world.group.add(node)
  const id = `edit-${++seq}`
  const r = Math.max(0.4, prop.footprint)
  const collider: Aabb = { x0: pt.x - r, z0: pt.z - r, x1: pt.x + r, z1: pt.z + r }
  world.colliders.push(collider)
  registerInteractable({
    id, kind: 'prop', x: pt.x, z: pt.z, labelY: 1.0, radius: r + 1.8,
    focusName: () => prop.name,
    prompt: () => (editorMode.value ? '[E] Remove' : prop.usage),
    onInteract: editorMode.value ? () => removePlaced(id) : undefined
  })
  placed.push({ id, node, collider })
  return prop.name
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
  return true
}

/** Is this interactable id a placed editor object (so [E] removes it)? */
export const isPlaced = (id: string): boolean => placed.some((p) => p.id === id)

export const clearEditor = (): void => { placed = []; engineRef = null; editorMode.value = false }
