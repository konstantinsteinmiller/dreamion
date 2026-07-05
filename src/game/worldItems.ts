import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import type { DreamEngine } from '@/dream/engine'
import { registerInteractable, unregisterInteractable } from './interactables'
import { itemDef } from './data/items'
import { addItem } from './systems/inventory'

/**
 * World items — physical item entities the player can focus and pick up
 * (design doc: interaction ≤150-200 cm, control lock during the pickup
 * beat, then the entity leaves the world list and enters the inventory
 * array). Rendered as small camera-facing icon billboards.
 */

export interface WorldItemHandle {
  uid: string
  remove: () => void
}

export interface SpawnWorldItemOpts {
  count?: number
  /** Rest height (e.g. table tops). Default 0 = ground. */
  y?: number
  /** Focus label (i18n-live closure — usually the item name × count). */
  label: () => string
  /** Prompt verb (usually t('dream.actions.pickUp')). */
  prompt: () => string
  /** Fired after the item entered the inventory. */
  onPickedUp?: (itemId: string, count: number) => void
  /** P10 hook — owned items trigger theft perception when taken. */
  ownedBy?: string
}

let uidSeq = 0

export const spawnWorldItem = (
  engine: DreamEngine,
  itemId: string,
  x: number,
  z: number,
  opts: SpawnWorldItemOpts
): WorldItemHandle | null => {
  const def = itemDef(itemId)
  if (!def) return null
  const world = engine.getWorld()
  const count = opts.count ?? 1
  const y = opts.y ?? 0

  const geo = new THREE.PlaneGeometry(0.5, 0.5)
  geo.translate(0, 0.25, 0)
  const mesh = new THREE.Mesh(geo, cutoutMaterial(`item-${def.icon}`, { doubleSide: true }))
  mesh.position.set(x, y + 0.02, z)
  world.group.add(mesh)
  world.billboards.push(mesh)

  const uid = `witem-${itemId}-${++uidSeq}`
  let removed = false
  const remove = (): void => {
    if (removed) return
    removed = true
    unregisterInteractable(uid)
    world.group.remove(mesh)
    const idx = world.billboards.indexOf(mesh)
    if (idx >= 0) world.billboards.splice(idx, 1)
    mesh.geometry.dispose()
  }

  registerInteractable({
    id: uid,
    kind: 'item',
    x,
    z,
    labelY: y + 0.65,
    focusName: opts.label,
    prompt: opts.prompt,
    onInteract: () => {
      engine.lockControls(450) // G2's pickup-animation beat
      addItem(itemId, count)
      remove()
      opts.onPickedUp?.(itemId, count)
    }
  })

  return { uid, remove }
}
