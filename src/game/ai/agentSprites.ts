import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import type { NpcAgent } from './agent'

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
    this.sprites.push({ agent, idle, walk, baseY: 0, h })
  }

  /** Sync sprite transforms to agent state — call each frame. */
  update(): void {
    for (const s of this.sprites) {
      const walking = s.agent.anim === 'walk'
      const stepUp = walking && Math.floor(s.agent.animPhase) % 2 === 1
      s.idle.visible = !(walking && stepUp)
      s.walk.visible = walking && stepUp
      // lie/sit lower the sprite anchor
      const drop = s.agent.anim === 'sleep' ? 0.55 : s.agent.anim === 'sit' ? 0.28 : 0
      for (const m of [s.idle, s.walk]) {
        m.position.set(s.agent.x, -drop, s.agent.z)
        // sleeping monsters/humans tip over slightly
        m.rotation.z = s.agent.anim === 'sleep' ? 1.15 : 0
      }
    }
  }

  /** Reflect a state-driven texture change (e.g. beast → attack tint). */
  setTint(agentId: string, color: number): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      for (const m of [s.idle, s.walk]) {
        (m.material as THREE.MeshBasicMaterial).color.set(color)
      }
    }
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
