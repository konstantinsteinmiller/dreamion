import * as THREE from 'three'

/**
 * Dragonfly poison bolt — a toxic-green sibling of `harpyBoltMesh.ts` (same
 * proven rig: hot core + glow shells + comet trail + orbiting sparks, all
 * additive unlit spheres/cones so many can fly at once cheaply), recolored
 * to read as a venomous globule rather than bio-arcane magic: a sickly
 * yellow-green core, a murky bile-green outer glow, and a drippy toxic trail.
 *
 * Callers own the lifecycle exactly like `HarpyBolt`: add `mesh` to the world
 * group, set `.position` each frame, call `update(dt, dir)`, `dispose()` on despawn.
 */

export interface DragonflyBolt {
  mesh: THREE.Object3D
  update(dt: number, dir?: THREE.Vector3): void
  dispose(): void
}

// Venomous palette: a pale toxic-yellow core fading into bile green.
const CORE_COLOR = 0xd8ff8a
const GLOW_GREEN = 0x7ac81a
const GLOW_MURK = 0x3a5c14

const boltMaterial = (color: number, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })

const SPARK_COUNT = 6
const _tmpDir = new THREE.Vector3()
const _tmpQuat = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)

interface Spark {
  mesh: THREE.Mesh
  phase: number
  radius: number
  speed: number
  bob: number
  tilt: number
}

/** Create the dragonfly's toxic bolt VFX. */
export const createDragonflyBolt = (): DragonflyBolt => {
  const mesh = new THREE.Group()

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const track = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const trackMat = <T extends THREE.Material>(m: T): T => (materials.push(m), m)

  // ── venomous core (small, sickly-bright) ──
  const coreGeo = track(new THREE.SphereGeometry(0.14, 12, 10))
  const coreMat = trackMat(boltMaterial(CORE_COLOR, 0.92))
  const core = new THREE.Mesh(coreGeo, coreMat)
  core.renderOrder = 6
  mesh.add(core)

  // ── glow shells (bile-green fading to a murky dark green) ──
  const innerGlowGeo = track(new THREE.SphereGeometry(0.3, 10, 8))
  const innerGlowMat = trackMat(boltMaterial(GLOW_GREEN, 0.5))
  const innerGlow = new THREE.Mesh(innerGlowGeo, innerGlowMat)
  innerGlow.renderOrder = 5
  mesh.add(innerGlow)

  const outerGlowGeo = track(new THREE.SphereGeometry(0.52, 10, 8))
  const outerGlowMat = trackMat(boltMaterial(GLOW_MURK, 0.3))
  const outerGlow = new THREE.Mesh(outerGlowGeo, outerGlowMat)
  outerGlow.renderOrder = 4
  mesh.add(outerGlow)

  // ── a dripping toxic trail: a stretched teardrop cone trailing behind ──
  const trailGeo = track(new THREE.ConeGeometry(0.26, 1.3, 10, 1, true))
  trailGeo.translate(0, -0.65, 0)
  const trailMat = trackMat(boltMaterial(GLOW_GREEN, 0.42))
  const trail = new THREE.Mesh(trailGeo, trailMat)
  trail.renderOrder = 3
  mesh.add(trail)

  // a second, murkier drip trail for depth
  const trail2Geo = track(new THREE.ConeGeometry(0.13, 1.9, 8, 1, true))
  trail2Geo.translate(0, -0.95, 0)
  const trail2Mat = trackMat(boltMaterial(GLOW_MURK, 0.32))
  const trail2 = new THREE.Mesh(trail2Geo, trail2Mat)
  trail2.renderOrder = 3
  mesh.add(trail2)

  const trailPivot = new THREE.Group()
  trailPivot.add(trail)
  trailPivot.add(trail2)
  mesh.add(trailPivot)

  // ── a few venomous droplets orbiting the core (fewer/slower than the
  //    harpy's frantic sparks — this reads as a heavy, dripping globule) ──
  const sparkGeo = track(new THREE.PlaneGeometry(0.1, 0.1))
  const sparks: Spark[] = []
  for (let i = 0; i < SPARK_COUNT; i++) {
    const mat = trackMat(boltMaterial(i % 2 === 0 ? GLOW_GREEN : CORE_COLOR, 0.8))
    const s = new THREE.Mesh(sparkGeo, mat)
    s.renderOrder = 6
    mesh.add(s)
    sparks.push({
      mesh: s,
      phase: (i / SPARK_COUNT) * Math.PI * 2,
      radius: 0.26 + Math.random() * 0.18,
      speed: 2.2 + Math.random() * 2.2,
      bob: 0.1 + Math.random() * 0.1,
      tilt: (i / SPARK_COUNT) * Math.PI
    })
  }

  let t = Math.random() * 10

  const update = (dt: number, dir?: THREE.Vector3): void => {
    t += dt

    const pulse = 0.85 + 0.15 * Math.sin(t * 6.0)
    const breath = 0.92 + 0.08 * Math.sin(t * 2.0)

    core.scale.setScalar(pulse)
    coreMat.opacity = 0.8 + 0.15 * Math.sin(t * 9.0)

    innerGlow.scale.setScalar(breath * (0.95 + 0.1 * Math.sin(t * 4.4)))
    innerGlowMat.opacity = 0.38 + 0.14 * Math.sin(t * 3.6 + 1.1)

    outerGlow.scale.setScalar(breath * (1.0 + 0.12 * Math.sin(t * 2.9 + 0.6)))
    outerGlowMat.opacity = 0.2 + 0.1 * Math.sin(t * 2.3)

    innerGlow.rotation.y += dt * 1.3
    innerGlow.rotation.x += dt * 0.7
    outerGlow.rotation.y -= dt * 0.9

    if (dir && (dir.x !== 0 || dir.y !== 0 || dir.z !== 0)) {
      _tmpDir.copy(dir).normalize()
      _tmpQuat.setFromUnitVectors(UP, _tmpDir)
      trailPivot.quaternion.copy(_tmpQuat)
    }
    const trailPulse = 0.86 + 0.14 * Math.sin(t * 5.0)
    trail.scale.set(pulse, trailPulse, pulse)
    trail2.scale.set(pulse, 0.82 + 0.18 * Math.sin(t * 6.6 + 1.8), pulse)
    trailMat.opacity = 0.3 + 0.1 * Math.sin(t * 4.6)
    trail2Mat.opacity = 0.22 + 0.09 * Math.sin(t * 6.1 + 0.9)

    for (const sp of sparks) {
      const a = sp.phase + t * sp.speed
      const ct = Math.cos(sp.tilt)
      const st = Math.sin(sp.tilt)
      const ox = Math.cos(a) * sp.radius
      const oz = Math.sin(a) * sp.radius
      const oy = Math.sin(a * 1.3) * sp.bob
      sp.mesh.position.set(ox, oy * ct - oz * st, oy * st + oz * ct)
      const sPulse = 0.6 + 0.4 * Math.sin(a * 2.0)
      sp.mesh.scale.setScalar(0.65 + sPulse)
      ;(sp.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.45 * sPulse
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
