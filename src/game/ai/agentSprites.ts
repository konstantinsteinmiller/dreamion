import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import type { NpcAgent } from './agent'

const FLASH_RED = new THREE.Color(0xff4030)
const FLASH_BLUE = new THREE.Color(0x60a0ff)

/**
 * Renders AI agents as camera-facing billboards with a 2-frame walk cycle.
 * Each agent gets an idle mesh and a walk mesh at the same anchor; we toggle
 * visibility by anim state + `animPhase` parity so walking villagers/wolves
 * visibly step. Sleeping/sitting lower the sprite slightly.
 */

interface AgentSprite {
  agent: NpcAgent
  idle: THREE.Mesh
  walk: THREE.Mesh
  baseY: number
  h: number
  /** Transient combat flash: red on hit, blue on block; decays to 0. */
  flash: number
  block: number
  jolt: number
  /** Forward attack lunge (+recoil back): rises then settles. */
  lunge: number
  tint: number
}

export class AgentSpriteSet {
  private sprites: AgentSprite[] = []
  constructor(private group: THREE.Group, private billboards: THREE.Mesh[]) {}

  add(agent: NpcAgent, idleTex: string, walkTex: string, w: number, h: number): void {
    const mk = (tex: string): THREE.Mesh => {
      const geo = new THREE.PlaneGeometry(w, h)
      geo.translate(0, h / 2, 0)
      const mesh = new THREE.Mesh(geo, cutoutMaterial(tex, { doubleSide: true }))
      mesh.position.set(agent.x, 0, agent.z)
      this.group.add(mesh)
      this.billboards.push(mesh)
      return mesh
    }
    const idle = mk(idleTex)
    const walk = mk(walkTex)
    walk.visible = false
    this.sprites.push({ agent, idle, walk, baseY: 0, h, flash: 0, block: 0, jolt: 0, lunge: 0, tint: 0xffffff })
  }

  /** Trigger a combat reaction on an agent: 'hit' (red flash + recoil),
   *  'block' (blue flash + brief lean), or 'attack' (forward lunge tell). */
  react(agentId: string, kind: 'hit' | 'block' | 'attack'): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      if (kind === 'block') s.block = 1
      else if (kind === 'attack') s.lunge = 1
      else { s.flash = 1; s.jolt = 0.22 }
    }
  }

  private _c = new THREE.Color()

  /** Sync sprite transforms to agent state — call each frame. */
  update(dt = 0.016): void {
    for (const s of this.sprites) {
      const walking = s.agent.anim === 'walk'
      const stepUp = walking && Math.floor(s.agent.animPhase) % 2 === 1
      s.idle.visible = !(walking && stepUp)
      s.walk.visible = walking && stepUp
      // decay transient combat reactions
      s.flash = Math.max(0, s.flash - dt * 5)
      s.block = Math.max(0, s.block - dt * 4)
      s.jolt = Math.max(0, s.jolt - dt * 1.6)
      s.lunge = Math.max(0, s.lunge - dt * 3.5)
      // lie/sit lower the sprite anchor
      const drop = s.agent.anim === 'sleep' ? 0.55 : s.agent.anim === 'sit' ? 0.28 : 0
      // recoil (hit) shoves the sprite back along facing; lunge (attack)
      // drives it FORWARD along facing — a quick sin() surge then settle
      const lungeF = Math.sin(s.lunge * Math.PI) * 0.5
      const fwd = s.jolt - lungeF // forward = -facing, so subtract lunge
      const rx = Math.sin(s.agent.yaw) * fwd
      const rz = Math.cos(s.agent.yaw) * fwd
      for (const m of [s.idle, s.walk]) {
        m.position.set(s.agent.x + rx, -drop - s.flash * 0.04, s.agent.z + rz)
        m.rotation.z = s.agent.anim === 'sleep' ? 1.15 : s.block * -0.22
        // colour: base tint, flashed red on hit / blue on block
        this._c.set(s.tint)
        if (s.flash > 0) this._c.lerp(FLASH_RED, s.flash * 0.8)
        else if (s.block > 0) this._c.lerp(FLASH_BLUE, s.block * 0.7)
        ;(m.material as THREE.MeshBasicMaterial).color.copy(this._c)
        const punch = 1 + s.flash * 0.1
        m.scale.set(punch, 1 + s.flash * 0.05, punch)
      }
    }
  }

  /** Reflect a state-driven texture change (e.g. beast → attack tint). */
  setTint(agentId: string, color: number): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.tint = color
      for (const m of [s.idle, s.walk]) {
        (m.material as THREE.MeshBasicMaterial).color.set(color)
      }
    }
  }

  has(agentId: string): boolean {
    return this.sprites.some((s) => s.agent.id === agentId)
  }

  dispose(): void {
    for (const s of this.sprites) {
      for (const m of [s.idle, s.walk]) {
        this.group.remove(m)
        const i = this.billboards.indexOf(m)
        if (i >= 0) this.billboards.splice(i, 1)
        m.geometry.dispose()
      }
    }
    this.sprites = []
  }
}
