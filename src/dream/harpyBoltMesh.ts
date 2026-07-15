import * as THREE from 'three'

/**
 * Harpy magic bolt — an ultra-high-fidelity, fully procedural glowing projectile
 * fired by flying Harpy monsters at the player. It reads as sickly bio-arcane
 * magic: a hot near-white core wrapped in pulsing green→violet glow shells,
 * dragging a stretched comet trail behind its travel direction, with a swarm of
 * tiny sparks swirling around it.
 *
 * Everything is built from low-poly spheres/cones and additive `MeshBasicMaterial`
 * (unlit, no textures) so several bolts can fly at once cheaply. Callers own the
 * lifecycle: add `mesh` to the world group, set `mesh.position` each frame, call
 * `update(dt, dir)` with the normalized velocity, and `dispose()` on despawn.
 */

export interface HarpyBolt {
  /** The root object — add to the world group and set its .position each frame. */
  mesh: THREE.Object3D
  /** Advance the animation. dtSeconds since last frame; the bolt travels along `dir` (unit vec) for orienting the trail. */
  update(dt: number, dir?: THREE.Vector3): void
  /** Dispose all geometries/materials and remove children. */
  dispose(): void
}

// Sickly bio-arcane palette: hot core → green → violet.
const CORE_COLOR = 0xffffff
const GLOW_GREEN = 0x8fff6a
const GLOW_VIOLET = 0xa060ff

// A tiny additive material factory — every layer shares these flags.
const boltMaterial = (color: number, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })

const SPARK_COUNT = 7
const _tmpDir = new THREE.Vector3()
const _tmpQuat = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)

interface Spark {
  mesh: THREE.Mesh
  /** orbit angle offset */
  phase: number
  /** orbit radius */
  radius: number
  /** angular speed */
  speed: number
  /** vertical bob amount */
  bob: number
  /** which axis plane it orbits in (tilt) */
  tilt: number
}

/** Create an ultra-HF harpy magic bolt VFX. */
export const createHarpyBolt = (): HarpyBolt => {
  const mesh = new THREE.Group()

  // Track everything we allocate so dispose() is exhaustive.
  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const track = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const trackMat = <T extends THREE.Material>(m: T): T => (materials.push(m), m)

  // ── hot near-white core (small, bright) ──
  const coreGeo = track(new THREE.SphereGeometry(0.16, 12, 10))
  const coreMat = trackMat(boltMaterial(CORE_COLOR, 0.95))
  const core = new THREE.Mesh(coreGeo, coreMat)
  core.renderOrder = 6
  mesh.add(core)

  // ── glow shells (larger, low-opacity, green fading to violet) ──
  const innerGlowGeo = track(new THREE.SphereGeometry(0.34, 10, 8))
  const innerGlowMat = trackMat(boltMaterial(GLOW_GREEN, 0.5))
  const innerGlow = new THREE.Mesh(innerGlowGeo, innerGlowMat)
  innerGlow.renderOrder = 5
  mesh.add(innerGlow)

  const outerGlowGeo = track(new THREE.SphereGeometry(0.6, 10, 8))
  const outerGlowMat = trackMat(boltMaterial(GLOW_VIOLET, 0.28))
  const outerGlow = new THREE.Mesh(outerGlowGeo, outerGlowMat)
  outerGlow.renderOrder = 4
  mesh.add(outerGlow)

  // ── comet trail: a stretched teardrop cone pointing backwards along travel ──
  // Cone default axis is +Y with the tip at +Y; translate so the wide base sits
  // at the bolt centre and the tip trails behind. We reorient it in update().
  const trailGeo = track(new THREE.ConeGeometry(0.3, 1.5, 12, 1, true))
  trailGeo.translate(0, -0.75, 0) // base at origin, tip at -Y (local "back")
  const trailMat = trackMat(boltMaterial(GLOW_GREEN, 0.4))
  const trail = new THREE.Mesh(trailGeo, trailMat)
  trail.renderOrder = 3
  mesh.add(trail)

  // a second, thinner violet trail for depth/shimmer
  const trail2Geo = track(new THREE.ConeGeometry(0.16, 2.3, 10, 1, true))
  trail2Geo.translate(0, -1.15, 0)
  const trail2Mat = trackMat(boltMaterial(GLOW_VIOLET, 0.3))
  const trail2 = new THREE.Mesh(trail2Geo, trail2Mat)
  trail2.renderOrder = 3
  mesh.add(trail2)

  // The trail meshes share a pivot so we orient them together.
  const trailPivot = new THREE.Group()
  trailPivot.add(trail)
  trailPivot.add(trail2)
  mesh.add(trailPivot)

  // ── orbiting spark particles (tiny additive quads swirling around the core) ──
  const sparkGeo = track(new THREE.PlaneGeometry(0.11, 0.11))
  const sparks: Spark[] = []
  for (let i = 0; i < SPARK_COUNT; i++) {
    // Alternate spark tint between the green and violet ends of the palette.
    const mat = trackMat(boltMaterial(i % 2 === 0 ? GLOW_GREEN : GLOW_VIOLET, 0.85))
    const s = new THREE.Mesh(sparkGeo, mat)
    s.renderOrder = 6
    mesh.add(s)
    sparks.push({
      mesh: s,
      phase: (i / SPARK_COUNT) * Math.PI * 2,
      radius: 0.3 + Math.random() * 0.22,
      speed: 3.5 + Math.random() * 3.5,
      bob: 0.12 + Math.random() * 0.14,
      tilt: (i / SPARK_COUNT) * Math.PI,
    })
  }

  let t = Math.random() * 10 // desync instances

  const update = (dt: number, dir?: THREE.Vector3): void => {
    t += dt

    // pulse: a slow living breath + a faster shimmer
    const pulse = 0.82 + 0.18 * Math.sin(t * 7.0)
    const breath = 0.9 + 0.1 * Math.sin(t * 2.3)

    core.scale.setScalar(pulse)
    coreMat.opacity = 0.85 + 0.15 * Math.sin(t * 11.0)

    innerGlow.scale.setScalar(breath * (0.95 + 0.12 * Math.sin(t * 5.0)))
    innerGlowMat.opacity = 0.4 + 0.15 * Math.sin(t * 4.0 + 1.3)

    outerGlow.scale.setScalar(breath * (1.0 + 0.14 * Math.sin(t * 3.3 + 0.7)))
    outerGlowMat.opacity = 0.22 + 0.1 * Math.sin(t * 2.7)

    // subtle self-rotation so the glow shells shimmer
    innerGlow.rotation.y += dt * 1.7
    innerGlow.rotation.x += dt * 0.9
    outerGlow.rotation.y -= dt * 1.1

    // trail: the cones were built along local -Y with their tips trailing, so
    // mapping local +Y onto the travel dir puts the tips at -dir (behind us).
    if (dir && (dir.x !== 0 || dir.y !== 0 || dir.z !== 0)) {
      _tmpDir.copy(dir).normalize()
      _tmpQuat.setFromUnitVectors(UP, _tmpDir)
      trailPivot.quaternion.copy(_tmpQuat)
    }
    const trailPulse = 0.85 + 0.15 * Math.sin(t * 6.0)
    trail.scale.set(pulse, trailPulse, pulse)
    trail2.scale.set(pulse, 0.8 + 0.2 * Math.sin(t * 8.0 + 2.1), pulse)
    trailMat.opacity = 0.32 + 0.12 * Math.sin(t * 5.5)
    trail2Mat.opacity = 0.24 + 0.1 * Math.sin(t * 7.3 + 1.0)

    // sparks: swirl around the core on tilted orbits with a vertical bob
    for (const sp of sparks) {
      const a = sp.phase + t * sp.speed
      const ct = Math.cos(sp.tilt)
      const st = Math.sin(sp.tilt)
      const ox = Math.cos(a) * sp.radius
      const oz = Math.sin(a) * sp.radius
      const oy = Math.sin(a * 1.3) * sp.bob
      // rotate the (ox,oy) plane by tilt to spread orbits in 3D
      sp.mesh.position.set(ox, oy * ct - oz * st, oy * st + oz * ct)
      const sPulse = 0.6 + 0.4 * Math.sin(a * 2.0)
      sp.mesh.scale.setScalar(0.7 + sPulse)
      ;(sp.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.5 * sPulse
    }
  }

  const dispose = (): void => {
    for (const g of geometries) g.dispose()
    for (const m of materials) m.dispose()
    geometries.length = 0
    materials.length = 0
    mesh.clear()
    if (mesh.parent) mesh.parent.remove(mesh)
  }

  return { mesh, update, dispose }
}
