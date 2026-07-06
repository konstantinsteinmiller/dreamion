import * as THREE from 'three'

/**
 * A real 3D treasure chest built from flat-shaded primitives (matching the
 * game's unlit low-poly look): a wooden box body, a domed lid (half of a
 * cylinder) on a back-edge pivot so it can swing open, iron corner/rim bands
 * with a steel lock plate. The `valuable` variant swaps iron for brass and
 * adds a gem — the Gothic 2 "ornate chest" read.
 *
 * Returns the root group (position it in the world) and the `lidPivot`
 * (rotate its X to open: 0 = closed, ~-1.8 = open).
 */

export interface ChestHandle {
  root: THREE.Group
  lidPivot: THREE.Group
  /** half-extents for the collider (x,z) and full size for reference */
  half: { x: number; z: number }
}

const mat = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })

export const buildChest3D = (valuable = false): ChestHandle => {
  const wood = valuable ? 0x9a6838 : 0x8a5a2c
  const woodTop = valuable ? 0xbd8850 : 0xa86e34
  const band = valuable ? 0xc8a03a : 0x2c2824
  const bandL = valuable ? 0xf0d068 : 0x4a443c
  const steel = valuable ? 0xb98828 : 0x39485a
  const steelL = valuable ? 0xe8c860 : 0x5f7688

  const W = 1.0
  const D = 0.66
  const BH = 0.46 // body height
  const hx = W / 2
  const hz = D / 2

  const root = new THREE.Group()

  // ── body ──
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, BH, D), mat(wood))
  body.position.y = BH / 2
  root.add(body)

  const addBox = (parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color))
    m.position.set(x, y, z)
    parent.add(m)
  }

  // corner vertical bands (4 edges)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(root, 0.1, BH + 0.02, 0.1, sx * hx, BH / 2, sz * hz, band)
  }
  // front straps + a horizontal waist band
  addBox(root, 0.08, BH, 0.04, -0.24, BH / 2, hz + 0.005, band)
  addBox(root, 0.08, BH, 0.04, 0.24, BH / 2, hz + 0.005, band)
  addBox(root, W + 0.02, 0.08, D + 0.02, 0, BH * 0.62, 0, bandL)
  // rim band where the lid meets the body
  addBox(root, W + 0.04, 0.07, D + 0.04, 0, BH, 0, band)
  // steel lock plate on the front
  addBox(root, 0.2, 0.22, 0.05, 0, BH * 0.55, hz + 0.02, steel)
  addBox(root, 0.2, 0.04, 0.05, 0, BH * 0.55 + 0.09, hz + 0.03, steelL)
  addBox(root, 0.05, 0.08, 0.06, 0, BH * 0.5, hz + 0.03, valuable ? 0x8a6a24 : 0x14181e) // keyhole

  // ── domed lid on a back-edge pivot ──
  const lidPivot = new THREE.Group()
  lidPivot.position.set(0, BH, -hz) // hinge along the back-top edge
  // full cylinder along X; its lower half hides inside the body, leaving a
  // clean dome above (no theta-orientation guesswork)
  const domeGeo = new THREE.CylinderGeometry(0.32, 0.32, W, 20)
  domeGeo.rotateZ(Math.PI / 2)
  const dome = new THREE.Mesh(domeGeo, mat(wood))
  dome.position.set(0, 0, hz)
  lidPivot.add(dome)
  // lid ridge highlight
  addBox(lidPivot, W - 0.06, 0.05, 0.16, 0, 0.3, hz, woodTop)
  // lid iron straps at the two ends + a centre strap (thin rings hugging the
  // dome; their lower half hides inside the body just like the dome)
  for (const sx of [-0.42, 0, 0.42]) {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.06, 20), mat(band))
    strap.rotateZ(Math.PI / 2)
    strap.position.set(sx, 0, hz)
    lidPivot.add(strap)
  }
  if (valuable) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), mat(0xff5a6a))
    gem.position.set(0, 0.3, hz + 0.3)
    lidPivot.add(gem)
  }
  root.add(lidPivot)

  return { root, lidPivot, half: { x: hx, z: hz } }
}
