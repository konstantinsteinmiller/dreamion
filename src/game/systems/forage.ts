import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import type { DreamEngine } from '@/dream/engine'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import { addItem } from './inventory'

/**
 * Forageable plants — mushrooms and herbs that stand in the world as part of
 * the scenery (a fixed crossed-plane sprite, NOT a billboard) until the player
 * focuses and picks them, at which point the sprite is removed and the item
 * enters the inventory. Positions come from the world builders' `forage` list.
 */

export type ForageKind =
  | 'mushroomBrown' | 'mushroomRed' | 'mushroomCave' | 'herb' | 'berry'
  | 'healPlant' | 'healHerb' | 'healRoot'
  | 'manaNettle' | 'manaHerb' | 'manaRoot'
  | 'swiftLeaf' | 'kingsSorrel'

const DEF: Record<ForageKind, { tex: string; item: string; w: number; h: number }> = {
  mushroomBrown: { tex: 'mushroom-brown', item: 'mushroom', w: 0.74, h: 0.74 },
  mushroomRed: { tex: 'mushroom-red', item: 'mushroom', w: 0.74, h: 0.74 },
  mushroomCave: { tex: 'cave-mushroom', item: 'mushroom', w: 0.74, h: 0.74 },
  herb: { tex: 'herb-plant', item: 'herb', w: 0.72, h: 0.64 },
  // the FRUIT ingredient: cooking wants herbs, mushrooms AND fruit, and `apple`
  // was shop-only — berries grow wild along the hedgerows and forest edge
  berry: { tex: 'berry-bush', item: 'berry', w: 0.7, h: 0.6 },
  // ── the ALCHEMY plants. Each tier is visibly bigger than the last, so a
  //    player reads the value off the silhouette at range and walks to the good
  //    one — the tiering has to be legible in the world, not just the tooltip.
  healPlant: { tex: 'plant-heal-1', item: 'healPlant', w: 0.62, h: 0.56 },
  healHerb: { tex: 'plant-heal-2', item: 'healHerb', w: 0.74, h: 0.70 },
  healRoot: { tex: 'plant-heal-3', item: 'healRoot', w: 0.86, h: 0.86 },
  manaNettle: { tex: 'plant-mana-1', item: 'manaNettle', w: 0.62, h: 0.58 },
  manaHerb: { tex: 'plant-mana-2', item: 'manaHerb', w: 0.74, h: 0.72 },
  manaRoot: { tex: 'plant-mana-3', item: 'manaRoot', w: 0.86, h: 0.88 },
  swiftLeaf: { tex: 'plant-swift', item: 'swiftLeaf', w: 0.72, h: 0.66 },
  // the rarest thing that grows: only on the deep floors, and the gate on every
  // permanent elixir. Tallest of the lot so it is unmistakable in a dark cave.
  kingsSorrel: { tex: 'plant-sorrel', item: 'kingsSorrel', w: 0.80, h: 1.00 }
}

export const forageItemId = (kind: ForageKind): string => DEF[kind].item

let seq = 0

/** Plant a pickupable forage sprite at (x,z). Returns nothing — teardown is
 *  automatic on pickup (the scene clears remaining interactables on unmount). */
export const spawnForage = (
  engine: DreamEngine,
  kind: ForageKind,
  x: number,
  z: number,
  opts: { label: () => string; prompt: () => string }
): void => {
  const d = DEF[kind]
  const world = engine.getWorld()
  const grp = new THREE.Group()
  grp.position.set(x, 0, z)
  grp.rotation.y = Math.random() * Math.PI
  for (const r of [0, Math.PI / 2]) {
    const geo = new THREE.PlaneGeometry(d.w, d.h)
    geo.translate(0, d.h / 2, 0)
    const m = new THREE.Mesh(geo, cutoutMaterial(d.tex, { doubleSide: true }))
    m.rotation.y = r
    grp.add(m)
  }
  world.group.add(grp)

  const uid = `forage-${kind}-${++seq}`
  registerInteractable({
    id: uid,
    kind: 'item',
    x,
    z,
    labelY: d.h * 0.9,
    focusName: opts.label,
    prompt: opts.prompt,
    onInteract: () => {
      engine.lockControls(400) // pickup beat
      addItem(d.item, 1)
      world.group.remove(grp)
      grp.traverse((o) => { const mm = o as THREE.Mesh; if (mm.geometry) mm.geometry.dispose() })
      unregisterInteractable(uid)
    }
  })
}
