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
  const LR = 0.3 // lid dome radius
  // a HALF-cylinder (theta 0..PI = the +X half) rotated so it lies along X
  // with the flat face DOWN and the dome UP — a real chest lid, not a barrel
  const domeGeo = new THREE.CylinderGeometry(LR, LR, W, 20, 1, false, 0, Math.PI)
  domeGeo.rotateZ(Math.PI / 2)
  const dome = new THREE.Mesh(domeGeo, mat(wood))
  dome.position.set(0, 0, hz) // flat bottom rests on the body top (y = BH)
  lidPivot.add(dome)
  // a half-cylinder has no face across its flat (diametral) side, so the lid's
  // underside is open — you see straight through it once the lid swings up.
  // Cap it with a solid board so the open lid reads as a real lid, not a shell.
  addBox(lidPivot, W, 0.04, 2 * LR, 0, 0, hz, valuable ? 0x7a5228 : 0x6e481f)
  // ridge highlight along the crown
  addBox(lidPivot, W - 0.06, 0.05, 0.16, 0, LR, hz, woodTop)
  // iron straps: thin half-cylinder rings hugging the dome at the ends+centre
  for (const sx of [-0.42, 0, 0.42]) {
    const sg = new THREE.CylinderGeometry(LR + 0.015, LR + 0.015, 0.06, 20, 1, false, 0, Math.PI)
    sg.rotateZ(Math.PI / 2)
    const strap = new THREE.Mesh(sg, mat(band))
    strap.position.set(sx, 0, hz)
    lidPivot.add(strap)
  }
  // front lip band where the lid overhangs the body front
  addBox(lidPivot, W + 0.1, 0.14, 0.14, 0, 0.02, hz + LR, band)
  if (valuable) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), mat(0xff5a6a))
    gem.position.set(0, LR - 0.02, hz + LR - 0.05)
    lidPivot.add(gem)
  }
  root.add(lidPivot)

  return { root, lidPivot, half: { x: hx, z: hz } }
}
