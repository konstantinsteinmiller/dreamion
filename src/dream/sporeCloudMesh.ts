import * as THREE from 'three'

/**
 * Gasbag fungus spore cloud — a bioluminescent teal/violet sibling of
 * `dragonflyBoltMesh.ts` (same proven rig: hot core + glow shells + a
 * trailing puff + orbiting motes, all additive unlit spheres/cones so many
 * can fly at once cheaply), recolored to read as a lobbed cloud of spores
 * rather than a venomous globule: a pale teal core, a violet outer bloom,
 * and drifting spore motes instead of a drippy trail.
 *
 * Callers own the lifecycle exactly like `DragonflyBolt`: add `mesh` to the
 * world group, set `.position` each frame, call `update(dt, dir)`, `dispose()`
 * on despawn.
 */

export interface SporeCloud {
  mesh: THREE.Object3D
  update(dt: number, dir?: THREE.Vector3): void
  dispose(): void
}

// Bioluminescent palette: a pale teal core fading into deep violet.
const CORE_COLOR = 0x9dffe0
const GLOW_TEAL = 0x46e0c0
const GLOW_VIOLET = 0x5a3a7c

const cloudMaterial = (color: number, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })

const MOTE_COUNT = 7
const _tmpDir = new THREE.Vector3()
const _tmpQuat = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)

interface Mote {
  mesh: THREE.Mesh
  phase: number
  radius: number
  speed: number
  bob: number
  tilt: number
}

/** Create the gasbag fungus's spore-cloud VFX. */
export const createSporeCloud = (): SporeCloud => {
  const mesh = new THREE.Group()

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []
  const track = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g)
  const trackMat = <T extends THREE.Material>(m: T): T => (materials.push(m), m)

  // ── bioluminescent core (small, softly bright) ──
  const coreGeo = track(new THREE.SphereGeometry(0.15, 12, 10))
  const coreMat = trackMat(cloudMaterial(CORE_COLOR, 0.9))
  const core = new THREE.Mesh(coreGeo, coreMat)
  core.renderOrder = 6
  mesh.add(core)

  // ── glow shells (teal fading to a murky violet bloom) ──
  const innerGlowGeo = track(new THREE.SphereGeometry(0.34, 10, 8))
  const innerGlowMat = trackMat(cloudMaterial(GLOW_TEAL, 0.48))
  const innerGlow = new THREE.Mesh(innerGlowGeo, innerGlowMat)
  innerGlow.renderOrder = 5
  mesh.add(innerGlow)

  const outerGlowGeo = track(new THREE.SphereGeometry(0.58, 10, 8))
  const outerGlowMat = trackMat(cloudMaterial(GLOW_VIOLET, 0.3))
  const outerGlow = new THREE.Mesh(outerGlowGeo, outerGlowMat)
  outerGlow.renderOrder = 4
  mesh.add(outerGlow)

  // ── a billowing spore puff trailing behind (soft cone, not a sharp drip) ──
  const puffGeo = track(new THREE.ConeGeometry(0.3, 1.1, 10, 1, true))
  puffGeo.translate(0, -0.55, 0)
  const puffMat = trackMat(cloudMaterial(GLOW_TEAL, 0.36))
  const puff = new THREE.Mesh(puffGeo, puffMat)
  puff.renderOrder = 3
  mesh.add(puff)

  const puff2Geo = track(new THREE.ConeGeometry(0.16, 1.6, 8, 1, true))
  puff2Geo.translate(0, -0.8, 0)
  const puff2Mat = trackMat(cloudMaterial(GLOW_VIOLET, 0.28))
  const puff2 = new THREE.Mesh(puff2Geo, puff2Mat)
  puff2.renderOrder = 3
  mesh.add(puff2)

  const puffPivot = new THREE.Group()
  puffPivot.add(puff)
  puffPivot.add(puff2)
  mesh.add(puffPivot)

  // ── drifting spore motes orbiting the core — slower, lazier than a spark ──
  const moteGeo = track(new THREE.PlaneGeometry(0.11, 0.11))
  const motes: Mote[] = []
  for (let i = 0; i < MOTE_COUNT; i++) {
    const mat = trackMat(cloudMaterial(i % 2 === 0 ? GLOW_TEAL : CORE_COLOR, 0.75))
    const s = new THREE.Mesh(moteGeo, mat)
    s.renderOrder = 6
    mesh.add(s)
    motes.push({
      mesh: s,
      phase: (i / MOTE_COUNT) * Math.PI * 2,
      radius: 0.28 + Math.random() * 0.2,
      speed: 1.6 + Math.random() * 1.8,
      bob: 0.12 + Math.random() * 0.12,
      tilt: (i / MOTE_COUNT) * Math.PI
    })
  }

  let t = Math.random() * 10

  const update = (dt: number, dir?: THREE.Vector3): void => {
    t += dt

    const pulse = 0.86 + 0.14 * Math.sin(t * 5.4)
    const breath = 0.92 + 0.08 * Math.sin(t * 1.8)

    core.scale.setScalar(pulse)
    coreMat.opacity = 0.78 + 0.16 * Math.sin(t * 8.2)

    innerGlow.scale.setScalar(breath * (0.95 + 0.1 * Math.sin(t * 4.0)))
    innerGlowMat.opacity = 0.36 + 0.14 * Math.sin(t * 3.3 + 1.0)

    outerGlow.scale.setScalar(breath * (1.0 + 0.12 * Math.sin(t * 2.6 + 0.5)))
    outerGlowMat.opacity = 0.2 + 0.1 * Math.sin(t * 2.1)

    innerGlow.rotation.y += dt * 1.1
    innerGlow.rotation.x += dt * 0.6
    outerGlow.rotation.y -= dt * 0.8

    if (dir && (dir.x !== 0 || dir.y !== 0 || dir.z !== 0)) {
      _tmpDir.copy(dir).normalize()
      _tmpQuat.setFromUnitVectors(UP, _tmpDir)
      puffPivot.quaternion.copy(_tmpQuat)
    }
    const puffPulse = 0.85 + 0.15 * Math.sin(t * 4.4)
    puff.scale.set(pulse, puffPulse, pulse)
    puff2.scale.set(pulse, 0.82 + 0.18 * Math.sin(t * 5.8 + 1.6), pulse)
    puffMat.opacity = 0.3 + 0.1 * Math.sin(t * 4.1)
    puff2Mat.opacity = 0.22 + 0.09 * Math.sin(t * 5.4 + 0.8)

    for (const sp of motes) {
      const a = sp.phase + t * sp.speed
      const ct = Math.cos(sp.tilt)
      const st = Math.sin(sp.tilt)
      const ox = Math.cos(a) * sp.radius
      const oz = Math.sin(a) * sp.radius
      const oy = Math.sin(a * 1.2) * sp.bob
      sp.mesh.position.set(ox, oy * ct - oz * st, oy * st + oz * ct)
      const sPulse = 0.6 + 0.4 * Math.sin(a * 1.8)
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
