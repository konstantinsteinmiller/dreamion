import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { lightPool } from './decals'

/**
 * A dungeon portal: an arched, runed-stone GATE framing a swirling energy VEIL.
 *
 * The gate is real masonry (two piers, a semicircular arch of dressed arcane
 * stone, a keystone) studded with glowing runes. The veil is several layered
 * alpha-cutout vortex sprites (additive-blended, tinted to the portal's colour)
 * whose swirl texture spins and whose glow pulses, so it reads unmistakably as a
 * magical gateway rather than a flat coloured pane.
 *
 * Portals register into a module list; scenes drive them with `tickPortals(dt)`
 * and tear them down with `clearPortals()` on unmount (mirrors fireMesh).
 */

interface PortalLayer { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseOp: number; phase: number; spin: number }
interface Portal { layers: PortalLayer[]; runes: THREE.Mesh[]; t: number }

const portals: Portal[] = []
let veilMap: THREE.Texture | null = null // shared swirl texture, rotated each frame

/** Build a portal gate + veil at (cx,cz) under `parent`, tinted `tint`. */
export const buildPortal = (
  parent: THREE.Object3D,
  colliders: Array<{ x0: number; z0: number; x1: number; z1: number }> | null,
  cx: number,
  cz: number,
  tint = 0x3aa0ff
): void => {
  const archMat = tiledMaterial('portal-arch', 1, 2)

  // ── the gate: two piers, a semicircular arch, a keystone, a threshold step ──
  const pier = (dx: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4, 0.62), archMat)
    m.position.set(cx + dx, 2, cz)
    parent.add(m)
    if (colliders) colliders.push({ x0: cx + dx - 0.3, z0: cz - 0.35, x1: cx + dx + 0.3, z1: cz + 0.35 })
  }
  pier(-1.3)
  pier(1.3)
  // arch radius == pier-centre spacing (1.3) so its feet land squarely on the
  // pier tops (a wider radius sprang from the outer edge, leaving side gaps)
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.31, 10, 26, Math.PI), archMat)
  arch.position.set(cx, 4, cz) // half-ring seated on the two piers
  parent.add(arch)
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.66, 0.74), archMat)
  keystone.position.set(cx, 5.3, cz) // apex = 4 + radius
  parent.add(keystone)
  const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 1.0), archMat)
  step.position.set(cx, 0.15, cz)
  parent.add(step)
  lightPool(parent, cx, cz, 2.6, tint, 0.45) // the veil casts a cool glow on the floor

  // ── glowing runes on the piers + keystone (both faces) ──
  const runes: THREE.Mesh[] = []
  const addRune = (x: number, y: number, z: number, s: number): void => {
    for (const face of [0.32, -0.32]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(s, s), cutoutMaterial('portal-rune', { doubleSide: true }))
      r.material.transparent = true
      ;(r.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending
      ;(r.material as THREE.MeshBasicMaterial).depthWrite = false
      ;(r.material as THREE.MeshBasicMaterial).fog = false
      r.position.set(x, y, z + face)
      if (face < 0) r.rotation.y = Math.PI
      r.renderOrder = 5
      parent.add(r)
      runes.push(r)
    }
  }
  for (const dx of [-1.3, 1.3]) for (const y of [1.3, 2.6]) addRune(cx + dx, y, cz, 0.42)
  addRune(cx, 5.3, cz, 0.5) // keystone

  // ── the veil: layered swirling vortex sprites (additive, tinted, spinning) ──
  const base = cutoutMaterial('portal-veil', { doubleSide: true })
  if (base.map && !veilMap) {
    base.map.center.set(0.5, 0.5)
    base.map.wrapS = base.map.wrapT = THREE.RepeatWrapping
    veilMap = base.map
  }
  const col = new THREE.Color(tint)
  const bright = col.clone().lerp(new THREE.Color(0xffffff), 0.55)
  const layers: PortalLayer[] = []
  const mkLayer = (w: number, h: number, c: THREE.Color, op: number, ro: number, spin: number, phase: number): void => {
    const mat = new THREE.MeshBasicMaterial({
      map: base.map, color: c, transparent: true, opacity: op,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    mesh.position.set(cx, 2.0, cz)
    mesh.renderOrder = ro
    parent.add(mesh)
    layers.push({ mesh, mat, baseOp: op, phase, spin })
  }
  mkLayer(2.2, 3.3, col, 0.85, 2, 0.0, 0.0)          // outer haze, fills the doorway
  mkLayer(1.7, 2.7, bright, 0.7, 3, -0.5, 1.7)       // inner swirl, slow counter-spin
  mkLayer(1.0, 1.5, new THREE.Color(0xdff2ff), 0.85, 4, 0.9, 3.2) // bright core

  portals.push({ layers, runes, t: Math.random() * 6 })
}

/** Animate every live portal — call once per frame from the scene tick. */
export const tickPortals = (dt: number): void => {
  if (veilMap) veilMap.rotation += dt * 0.45 // the whole vortex slowly turns
  for (const p of portals) {
    p.t += dt
    for (const l of p.layers) {
      l.mat.opacity = l.baseOp * (0.78 + 0.22 * Math.sin(p.t * 2.2 + l.phase))
      if (l.spin) l.mesh.rotation.z += dt * l.spin // inner layers counter-rotate for depth
    }
    const flick = 0.7 + 0.3 * Math.sin(p.t * 3.1)
    for (const r of p.runes) (r.material as THREE.MeshBasicMaterial).opacity = flick
  }
}

/** Drop all portals (scene teardown). */
export const clearPortals = (): void => { portals.length = 0; veilMap = null }
