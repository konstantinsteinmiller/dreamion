import * as THREE from 'three'
import { cutoutMaterial } from './textures'
import { lightPool } from './decals'

/**
 * A volumetric campfire built from 8 interwoven flame planes — the classic
 * Minecraft/Gothic trick: several crossed alpha-cutout flame sprites rotated
 * around a shared vertical axis read as a 3D flame from every angle. Each plane
 * flickers (stretch + sway) on its own phase so the fire never looks static.
 *
 * Fires register into a module list; scenes drive them with `tickFires(dt)` and
 * tear them down with `clearFires()` on unmount.
 */

interface Fire {
  planes: THREE.Mesh[]
  t: number
  seed: number
}

const fires: Fire[] = []
const PLANES = 8

/** Build a fire at (x,z) under `parent`; returns the group so callers can tweak it. */
export const buildFire = (parent: THREE.Object3D, x: number, z: number, scale = 1): THREE.Group => {
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  const fw = 1.5 * scale
  const fh = 2.1 * scale
  const planes: THREE.Mesh[] = []
  for (let i = 0; i < PLANES; i++) {
    const geo = new THREE.PlaneGeometry(fw, fh)
    geo.translate(0, fh / 2, 0) // rise from the ground, pivot at the base
    const mat = cutoutMaterial('fire', { doubleSide: true })
    mat.fog = false
    const m = new THREE.Mesh(geo, mat)
    m.rotation.y = (i / PLANES) * Math.PI // 8 planes over 180° (double-sided)
    m.renderOrder = 4
    planes.push(m)
    group.add(m)
  }
  parent.add(group)
  // a soft warm light pool on the floor under every fire (P4 grounding/mood)
  lightPool(parent, x, z, Math.max(0.35, scale * 3.2), 0xffa848, 0.42)
  fires.push({ planes, t: Math.random() * 10, seed: Math.random() * 6 })
  return group
}

/** Animate every live fire — call once per frame from the scene tick. */
export const tickFires = (dt: number): void => {
  for (const f of fires) {
    f.t += dt
    for (let i = 0; i < f.planes.length; i++) {
      const p = f.planes[i]!
      const ph = f.t * 6 + i * 0.8 + f.seed
      p.scale.set(1 + Math.sin(ph) * 0.08, 1 + Math.sin(ph * 1.3) * 0.18, 1)
      p.rotation.z = Math.sin(ph * 0.7) * 0.06
      p.position.y = Math.abs(Math.sin(ph * 0.5)) * 0.04
    }
  }
}

/** Drop all fires (scene teardown). */
export const clearFires = (): void => { fires.length = 0 }
