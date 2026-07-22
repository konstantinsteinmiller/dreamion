import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { box, SKIN } from './worldKit'
import { groundShadow } from './decals'

/**
 * THE PROLOGUE SHIP — the grand merchant cog that carries the player (and
 * Samson, the adventurer from Triantos) to Dreamis in the intro cinematic.
 *
 * Built only while the intro plays: WorldScene adds the returned group to the
 * world, flies the camera around it, and removes it wholesale once the player
 * steps ashore. It is scenery for a scripted camera — no colliders, no walk
 * surfaces; nobody ever walks its deck under player control.
 *
 * The group is positioned at INTRO_SHIP (open water south of the harbour,
 * prow toward the town at −z); geometry is authored in LOCAL coordinates
 * around the group origin so the outro shot can sail the whole ship by
 * animating `group.position.z`.
 */

/** Where the ship rides at anchor when the intro opens (world coords, open sea —
 *  the shoreline is at z 42, the dock ends at z 47). */
export const INTRO_SHIP = { x: 0, z: 96 }
/** Top of the main-deck planks — feet height for anyone standing on deck. */
export const INTRO_SHIP_DECK_Y = 2.16
/** How deep the hull rides: the group sits this far below the waterline so the
 *  bob (±0.07) never lifts the hull bottom clear of the water. */
export const INTRO_SHIP_SINK = -0.18

export const buildIntroShip = (): THREE.Group => {
  const g = new THREE.Group()
  const hull = tiledMaterial('wall-planks', 2, 4)
  const deckMat = tiledMaterial('floor-wood', 3, 6)
  const dark = tiledMaterial('wood-dark', 1, 1)
  const flat = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })
  const gold = flat(0xc9a227)
  const sailMat = new THREE.MeshBasicMaterial({ color: 0xece4cf, side: THREE.DoubleSide })

  // ── hull — half again the size of the moored harbour cogs, riding deep ──
  groundShadow(g, 0, 0, 5.4, 0.35)
  box(g, null, 0, 1.05, 0, 4.6, 2.1, 14.0, hull) // main hull block
  // gilded sheer stripe along both flanks — the "very fancy" merchant's touch
  for (const s of [-1, 1]) box(g, null, s * (2.3 + SKIN), 1.78, 0.4, 0.06, 0.18, 12.4, gold)
  // pointed prow: angled plank pairs meeting at the stem (same trick as the cogs)
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 0.26), hull)
    p.position.set(s * 1.14, 1.08, -7.8)
    p.rotation.y = s * 0.78
    g.add(p)
  }
  box(g, null, 0, 2.2, -9.0, 0.34, 1.5, 0.4, dark) // stem post rising at the point
  // bowsprit spearing forward-and-up off the prow
  {
    const sprit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 3.2), dark)
    sprit.position.set(0, 2.7, -9.9)
    sprit.rotation.x = 0.32
    g.add(sprit)
  }
  box(g, null, 0, 1.5, 7.05, 4.3, 1.9, 0.34, hull) // transom (stern face)
  box(g, null, 0, 2.62, 7.06, 3.6, 0.3, 0.2, gold) // gilt taffrail across the stern

  // ── decks (each proud of its rim by a SKIN — never coplanar, no z-fight) ──
  box(g, null, 0, 2.1 + SKIN, 0.4, 4.1, 0.12, 12.6, deckMat) // main deck
  for (const s of [-1, 1]) box(g, null, s * 2.18, 2.5, 0.4, 0.14, 0.55, 12.6, dark) // gunwale rails
  // forecastle — a raised platform over the prow
  box(g, null, 0, 2.75, -5.6, 3.4, 0.7, 2.6, hull)
  box(g, null, 0, 3.1 + SKIN, -5.6, 3.2, 0.12, 2.4, deckMat)
  // sterncastle — captain's cabin with a quarterdeck on top
  box(g, null, 0, 3.0, 5.3, 4.0, 1.9, 3.4, hull)
  box(g, null, 0, 3.95 + SKIN, 5.3, 3.8, 0.12, 3.2, deckMat) // quarterdeck
  box(g, null, 0, 4.3, 5.3, 3.9, 0.14, 3.3, dark) // quarterdeck rail cap
  box(g, null, 0, 2.7, 3.58, 0.9, 1.1, 0.1, dark) // cabin door (faces the main deck)
  for (const s of [-1, 1]) box(g, null, s * 1.1, 2.9, 3.57, 0.5, 0.5, 0.08, gold) // gilt cabin windows
  // twin stern lanterns — warm glow over the taffrail
  for (const s of [-1, 1]) box(g, null, s * 1.5, 3.4, 7.1, 0.22, 0.3, 0.22, flat(0xffd980))

  // ── rigging: two masts, big square sails, pennants ──
  const mast = (x: number, z: number, h: number, sailW: number, sailH: number): void => {
    box(g, null, x, 2.1 + h / 2, z, 0.3, h, 0.3, dark) // mast
    box(g, null, x, 2.1 + h * 0.82, z, sailW + 0.5, 0.16, 0.16, dark) // yard
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(sailW, sailH), sailMat)
    sail.position.set(x, 2.1 + h * 0.82 - sailH / 2 - 0.15, z + 0.06)
    g.add(sail)
    box(g, null, x, 2.1 + h + 0.12, z, 0.18, 0.24, 0.18, flat(0x8a2f24)) // pennant knob
  }
  mast(0, -0.6, 8.6, 4.6, 3.6) // mainmast
  mast(0, -5.6, 5.6, 3.2, 2.4) // foremast (steps on the forecastle)

  // ── deck dressing: the merchant's cargo ──
  const barrel = (x: number, z: number): void => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.85, 10), hull)
    b.position.set(x, 2.1 + 0.45, z)
    g.add(b)
  }
  barrel(-1.5, 1.6)
  barrel(-1.15, 2.3)
  box(g, null, 1.45, 2.5, 2.1, 0.8, 0.8, 0.8, tiledMaterial('crate-b', 1, 1)) // shipping crate
  box(g, null, 1.35, 3.05, 1.95, 0.55, 0.5, 0.55, tiledMaterial('crate-b', 1, 1)) // stacked smaller crate

  g.position.set(INTRO_SHIP.x, INTRO_SHIP_SINK, INTRO_SHIP.z)
  return g
}
