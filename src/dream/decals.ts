import * as THREE from 'three'
import { cutoutMaterial } from './textures'

/**
 * Ground decals (improvement-plan P4). Since the world is unlit
 * `MeshBasicMaterial`, we fake grounding + light mood cheaply with flat sprites
 * on the floor:
 *  - `groundShadow` — a soft dark blob under an object (contact shadow / fake AO).
 *  - `lightPool`    — a soft warm glow around a fire/lamp (additive-blended).
 * Both are radial `shadow-blob` / `light-pool` sprites laid flat just above y=0.
 */

let shadowMap: THREE.Texture | null = null
let poolMap: THREE.Texture | null = null

/** A soft contact shadow of `radius` under (x,z), laid flat at height `y`. */
export const groundShadow = (parent: THREE.Object3D, x: number, z: number, radius = 1, opacity = 0.5, y = 0.02): THREE.Mesh => {
  if (!shadowMap) shadowMap = (cutoutMaterial('shadow-blob', { doubleSide: true }) as THREE.MeshBasicMaterial).map
  const mat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false, color: 0x000000, fog: false })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, y, z)
  m.renderOrder = -1 // under everything else
  parent.add(m)
  return m
}

/** A soft additive light pool of `radius` around (x,z). */
export const lightPool = (parent: THREE.Object3D, x: number, z: number, radius = 2, color = 0xffb060, opacity = 0.5): THREE.Mesh => {
  if (!poolMap) poolMap = (cutoutMaterial('light-pool', { doubleSide: true }) as THREE.MeshBasicMaterial).map
  const mat = new THREE.MeshBasicMaterial({ map: poolMap, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, color, fog: false })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.03, z)
  m.renderOrder = 1
  parent.add(m)
  return m
}
