import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import type { NpcAgent } from './agent'

const FLASH_RED = new THREE.Color(0xff4030)
const FLASH_BLUE = new THREE.Color(0x60a0ff)

/**
 * Renders AI agents as EXTRUDED 2.5D characters, not flat planes: each agent
 * is a yaw-oriented slab — a front image, a back image, and several
 * solid-colour "core" silhouette layers stacked through the depth between
 * them. Oriented to the agent's facing (not billboarded), so as the camera
 * circles a character it sees the front, then a thick shaded side, then the
 * back — giving real volume. A 2-frame walk cycle swaps the front image.
 */

const DEPTH = 0.2 // slab thickness (metres)
const CORE_LAYERS = 3
const BASE_Y = 0.06 // lift feet just above the paving so ground doesn't clip them

interface AgentSprite {
  agent: NpcAgent
  group: THREE.Group
  front: THREE.Mesh
  walk: THREE.Mesh
  back: THREE.Mesh
  cores: THREE.Mesh[]
  all: THREE.Mesh[]
  h: number
  flash: number
  block: number
  jolt: number
  lunge: number
  tint: number
  dead: boolean
}

export class AgentSpriteSet {
  private sprites: AgentSprite[] = []
  private _c = new THREE.Color()
  // `billboards` kept for signature compatibility (extruded sprites are
  // yaw-oriented, so they are NOT registered for camera billboarding)
  constructor(private group: THREE.Group, private _billboards: THREE.Mesh[]) { void _billboards }

  add(agent: NpcAgent, idleTex: string, walkTex: string, w: number, h: number, backTex?: string): void {
    const group = new THREE.Group()
    const plane = (tex: string, z: number, opts: { tint?: number; back?: boolean; core?: boolean } = {}): THREE.Mesh => {
      const geo = new THREE.PlaneGeometry(w, h)
      geo.translate(0, h / 2, 0)
      const mat = cutoutMaterial(tex, { doubleSide: opts.core === true, tint: opts.tint })
      if (!opts.core) mat.side = opts.back ? THREE.BackSide : THREE.FrontSide
      const m = new THREE.Mesh(geo, mat)
      m.position.z = z
      if (opts.back) m.rotation.y = Math.PI
      group.add(m)
      return m
    }
    const front = plane(idleTex, DEPTH / 2)
    const walk = plane(walkTex, DEPTH / 2)
    walk.visible = false
    const back = plane(backTex ?? idleTex, -DEPTH / 2, { back: true })
    // a few interior layers of the SAME image give the slab quiet thickness at
    // an angle; from the front they line up exactly behind the front image, so
    // there is no seam or double-edge (the old cross-hatch cores caused that)
    const cores: THREE.Mesh[] = []
    for (let i = 0; i < CORE_LAYERS; i++) {
      const z = DEPTH / 2 - (DEPTH / (CORE_LAYERS + 1)) * (i + 1)
      const c = Math.round((0.86 - i * 0.06) * 255) // subtle depth shading
      cores.push(plane(idleTex, z, { tint: (c << 16) | (c << 8) | c, core: true }))
    }
    group.position.set(agent.x, 0, agent.z)
    this.group.add(group)
    const all = [front, walk, back, ...cores]
    this.sprites.push({ agent, group, front, walk, back, cores, all, h, flash: 0, block: 0, jolt: 0, lunge: 0, tint: 0xffffff, dead: false })
  }

  /** camera position no longer needed (geometry is directional) — kept for
   *  signature compatibility with the scenes. */
  setCamera(_x: number, _z: number): void { /* no-op */ }

  react(agentId: string, kind: 'hit' | 'block' | 'attack'): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      if (kind === 'block') s.block = 1
      else if (kind === 'attack') s.lunge = 1
      else { s.flash = 1; s.jolt = 0.22 }
    }
  }

  /** Drop a slain agent to the ground, lying flat (a corpse, not a sleeper). */
  setDead(agentId: string): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.dead = true
      s.front.visible = true; s.walk.visible = false
    }
  }

  update(dt = 0.016): void {
    for (const s of this.sprites) {
      if (s.dead) {
        // collapse flat on the ground, facing where it fell
        s.group.position.set(s.agent.x, 0.04, s.agent.z)
        s.group.rotation.y = s.agent.yaw + Math.PI
        s.group.rotation.z = 1.52
        continue
      }
      const walking = s.agent.anim === 'walk'
      const stepUp = walking && Math.floor(s.agent.animPhase) % 2 === 1
      s.front.visible = !(walking && stepUp)
      s.walk.visible = walking && stepUp
      s.flash = Math.max(0, s.flash - dt * 5)
      s.block = Math.max(0, s.block - dt * 4)
      s.jolt = Math.max(0, s.jolt - dt * 1.6)
      s.lunge = Math.max(0, s.lunge - dt * 3.5)
      // feet stay planted on the ground: sit/sleep only dip slightly (they used
      // to sink the sprite half a body into the floor — the "falling through
      // the ground" bug). BASE_Y lifts the feet just above the paving so the
      // ground plane never clips the ankles.
      const drop = s.agent.anim === 'sleep' || s.agent.anim === 'sit' ? 0.06 : 0
      // recoil (hit) back along facing; lunge (attack) forward along facing
      const lungeF = Math.sin(s.lunge * Math.PI) * 0.5
      const fwd = s.jolt - lungeF
      const rx = Math.sin(s.agent.yaw) * fwd
      const rz = Math.cos(s.agent.yaw) * fwd
      // orient the slab to the agent's facing (front faces forward)
      s.group.position.set(s.agent.x + rx, BASE_Y - drop - s.flash * 0.04, s.agent.z + rz)
      s.group.rotation.y = s.agent.yaw + Math.PI
      // sleepers slump back against the wall rather than sinking into the floor
      s.group.rotation.z = s.agent.anim === 'sleep' ? 0.85 : s.block * -0.22
      const punch = 1 + s.flash * 0.1
      s.group.scale.set(punch, 1 + s.flash * 0.05, punch)
      // colour: base tint, flashed red on hit / blue on block (front + back)
      this._c.set(s.tint)
      if (s.flash > 0) this._c.lerp(FLASH_RED, s.flash * 0.8)
      else if (s.block > 0) this._c.lerp(FLASH_BLUE, s.block * 0.7)
      for (const m of [s.front, s.walk, s.back]) (m.material as THREE.MeshBasicMaterial).color.copy(this._c)
    }
  }

  /** State-driven base tint (e.g. dead → grey, role colour). */
  setTint(agentId: string, color: number): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.tint = color
      for (const m of [s.front, s.walk, s.back]) (m.material as THREE.MeshBasicMaterial).color.set(color)
    }
  }

  has(agentId: string): boolean {
    return this.sprites.some((s) => s.agent.id === agentId)
  }

  dispose(): void {
    for (const s of this.sprites) {
      this.group.remove(s.group)
      for (const m of s.all) m.geometry.dispose()
    }
    this.sprites = []
  }
}
