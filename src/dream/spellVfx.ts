import * as THREE from 'three'
import { spellDef } from '@/game/data/spells'

/**
 * Distinct per-spell projectile visuals. Our art is deliberately spare, so a
 * fireball must NOT read like a firebolt — every spell gets its own SHAPE
 * family (not just a recoloured orb), keyed off the spell id. The scenes call
 * `buildSpellMesh(spellId)` for the flying mesh and `orientSpell(mesh, vx,vy,vz)`
 * each frame; `spellSpins(mesh)` says whether it tumbles (orbs/cubes) or points
 * along its flight (lances/bolts/rain).
 *
 * Shape families:
 *   orb   — a glowing sphere (bolts). Size + colour separate fire/ice/zap.
 *   ball  — a BIG heavy orb with a wide corona (fireball).
 *   ember — a small mote with a faint tail (fire shower / pyrokinesis motes).
 *   drop  — a teardrop that points down its arc (fire rain).
 *   lance — a long thin spike that flies point-first + spins on its axis (ice lance).
 *   cube  — a tumbling crystalline block (ice cube).
 *   shard — a flat angular sliver (ice wave fan).
 *   spark — a tiny bright dart (zap).
 *   bolt  — a long jagged streak, points along flight (thunderbolt).
 *   strike— a tall thin bolt (thunderstorm).
 */

type Shape = 'orb' | 'ball' | 'ember' | 'drop' | 'lance' | 'cube' | 'shard' | 'spark' | 'bolt' | 'strike'

/** Per-spell shape. Falls back by teaching category so an unknown spell still
 *  looks element-appropriate and distinct from its neighbours. */
const SHAPE_BY_ID: Record<string, Shape> = {
  fireBolt: 'orb', fireball: 'ball', pyrokinesis: 'ember', fireStorm: 'ember', fireRain: 'drop',
  iceBolt: 'orb', iceLance: 'lance', iceCube: 'cube', iceWave: 'shard',
  zap: 'spark', thunderbolt: 'bolt', thunderstorm: 'strike'
}
const SHAPE_BY_CATEGORY: Record<string, Shape> = { fire: 'orb', ice: 'orb', lightning: 'spark', light: 'orb', summoning: 'orb' }

const shapeFor = (spellId: string): Shape => {
  if (SHAPE_BY_ID[spellId]) return SHAPE_BY_ID[spellId]!
  const cat = spellDef(spellId)?.category
  return (cat && SHAPE_BY_CATEGORY[cat]) || 'orb'
}

const basic = (color: number, opts: { opacity?: number; additive?: boolean } = {}): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color, fog: false, transparent: opts.opacity !== undefined || opts.additive,
    opacity: opts.opacity ?? 1, depthWrite: !(opts.additive), blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending
  })

/** A soft additive corona sphere around a core, sized `r`. */
const corona = (r: number, color: number, opacity = 0.32): THREE.Mesh =>
  new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), basic(color, { opacity, additive: true }))

const white = 0xffffff

/** Build the flying mesh for a spell projectile. Local forward is +z (so the
 *  scene can orient elongated shapes along their velocity with lookAt). */
export const buildSpellMesh = (spellId: string): THREE.Group => {
  const g = new THREE.Group()
  const spell = spellDef(spellId)
  const color = spell?.color ?? 0xffffff
  const shape = shapeFor(spellId)
  switch (shape) {
    case 'ball': {
      // a big, heavy orb with a bright core + wide double corona
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), basic(color)))
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), basic(0xfff2c0)))
      g.add(corona(0.44, color, 0.28))
      g.add(corona(0.62, color, 0.14))
      break
    }
    case 'ember': {
      // a small mote with a warm bright centre — reads as a flying spark
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), basic(0xfff0c0)))
      g.add(corona(0.22, color, 0.4))
      break
    }
    case 'drop': {
      // a teardrop of flame: a cone (point trailing) + core, oriented down-arc
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 8), basic(color, { opacity: 0.95, additive: true }))
      cone.rotation.x = Math.PI / 2 // taper points along -z; scene lookAt aims +z at velocity
      g.add(cone)
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), basic(0xffe08a)))
      break
    }
    case 'lance': {
      // a long thin ice spike, point-first (double cone), spins on its axis
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.8, 6), basic(color))
      spike.rotation.x = -Math.PI / 2 // tip toward +z
      spike.position.z = 0.2
      g.add(spike)
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), basic(0x9fdcff, { opacity: 0.8, additive: true }))
      tail.rotation.x = Math.PI / 2
      tail.position.z = -0.28
      g.add(tail)
      g.add(corona(0.16, color, 0.22))
      break
    }
    case 'cube': {
      // a tumbling crystalline block of ice
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), basic(color, { opacity: 0.85 }))
      g.add(box)
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), basic(0xffffff, { opacity: 0.9 })))
      g.add(corona(0.34, color, 0.16))
      break
    }
    case 'shard': {
      // a flat angular frost sliver (the ice-wave fan pieces)
      const geo = new THREE.ConeGeometry(0.18, 0.5, 3)
      const sh = new THREE.Mesh(geo, basic(color, { opacity: 0.9 }))
      sh.rotation.x = -Math.PI / 2
      sh.scale.set(1, 1, 0.35) // flatten into a sliver
      g.add(sh)
      g.add(corona(0.2, color, 0.18))
      break
    }
    case 'spark': {
      // a tiny, very bright dart of electricity
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), basic(white)))
      g.add(corona(0.2, color, 0.5))
      break
    }
    case 'bolt': {
      // a long jagged streak, flying point-first (thunderbolt)
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.9, 5), basic(white, { additive: true }))
      core.rotation.x = Math.PI / 2
      g.add(core)
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.9, 6), basic(color, { opacity: 0.35, additive: true }))
      glow.rotation.x = Math.PI / 2
      g.add(glow)
      break
    }
    case 'strike': {
      // a tall thin lightning strike (thunderstorm)
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), basic(white, { additive: true }))
      g.add(core) // vertical by default — a falling strike
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.2, 6), basic(color, { opacity: 0.3, additive: true }))
      g.add(glow)
      break
    }
    case 'orb':
    default: {
      // the workhorse bolt: a coloured core + halo. Fire orange, ice blue, etc.
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), basic(color)))
      g.add(corona(0.26, color, 0.32))
      break
    }
  }
  g.userData.spellShape = shape
  return g
}

/** Elongated shapes point along their velocity; the rest tumble. */
export const spellPointsForward = (mesh: THREE.Object3D): boolean => {
  const s = mesh.userData.spellShape as Shape | undefined
  return s === 'lance' || s === 'bolt' || s === 'drop'
}

/** Per-frame orientation for a spell mesh given its velocity. */
export const orientSpell = (mesh: THREE.Object3D, vx: number, vy: number, vz: number, dt: number): void => {
  const s = mesh.userData.spellShape as Shape | undefined
  if (spellPointsForward(mesh)) {
    mesh.lookAt(mesh.position.x + vx, mesh.position.y + vy, mesh.position.z + vz)
    if (s === 'lance') mesh.rotateZ(dt * 14) // spin on the flight axis
  } else if (s === 'cube') {
    mesh.rotation.x += dt * 5; mesh.rotation.y += dt * 6
  } else {
    mesh.rotation.y += dt * 8
  }
}
