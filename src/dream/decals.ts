import * as THREE from 'three'
import { cutoutMaterial } from './textures'

/**
 * Ground decals (improvement-plan P4). Since the world is unlit
 * `MeshBasicMaterial`, we fake grounding + light mood cheaply with flat sprites
 * on the floor:
 *  - `groundShadow` — a soft dark blob under an object (contact shadow / fake AO).
 *  - `lightPool`    — a soft warm glow around a fire/lamp (additive-blended).
 * Both are radial `shadow-blob` / `light-pool` sprites laid flat just above y=0.
 *
 * ── Why these carry `polygonOffset` ──
 * A decal is SUPPOSED to be coplanar with the ground — that is what makes it read
 * as painted on rather than floating, and lifting it would leave a visible gap at
 * a grazing angle. But two surfaces at the same depth have no ordering: the test
 * is decided per-pixel by float noise and flickers as the camera moves. That was
 * real here and not theoretical — `lightPool` sat at y=0.03 and the main street's
 * paving is at *exactly* y=0.03, so every street lantern's glow fought the cobbles
 * beneath it; `groundShadow`'s default y=0.02 collides with the building aprons
 * at 0.02 the same way.
 *
 * `depthWrite: false` does NOT prevent this — a decal still depth-TESTS, and
 * `LessEqualDepth` at equal depth is a coin flip. `polygonOffset` is the actual
 * cure: it biases the decal's depth a hair toward the camera at rasterization
 * time, so it wins the test everywhere, with no geometry change and no gap. This
 * is why the fix belongs HERE rather than in the y of every call site — it is
 * correct for every decal, including ones not written yet.
 */

/**
 * Depth bias for ANY surface deliberately laid on top of another — see the note
 * above. Negative pulls toward the camera. `-1 / -4` is the conventional decal
 * bias: enough to beat any tie at this world's scale, far too small to see.
 *
 * Spread this into the material of anything that lies flat ON the ground (bog
 * water, trap discs, blood, scorch marks). If a flat overlay does not carry it,
 * it WILL flicker the day someone puts the surface beneath it at the same y.
 */
export const DECAL_OFFSET = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 } as const

let shadowMap: THREE.Texture | null = null
let poolMap: THREE.Texture | null = null

/** A soft contact shadow of `radius` under (x,z), laid flat at height `y`. */
export const groundShadow = (parent: THREE.Object3D, x: number, z: number, radius = 1, opacity = 0.5, y = 0.02): THREE.Mesh => {
  if (!shadowMap) shadowMap = (cutoutMaterial('shadow-blob', { doubleSide: true }) as THREE.MeshBasicMaterial).map
  const mat = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity, depthWrite: false, color: 0x000000, fog: false, ...DECAL_OFFSET })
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
  const mat = new THREE.MeshBasicMaterial({ map: poolMap, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, color, fog: false, ...DECAL_OFFSET })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat)
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.03, z)
  m.renderOrder = 1
  parent.add(m)
  return m
}
