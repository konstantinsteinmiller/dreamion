// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { Waynet } from '@/game/ai/waynet'
import { NpcAgent } from '@/game/ai/agent'
import { AgentSpriteSet } from '@/game/ai/agentSprites'

/**
 * Lie-down / get-up: `sleep` is a TIMED pose change (upright → flat), and
 * dropping the anim runs the same tween in reverse (getting up). A sleeper
 * near a bed ends up lying ON it; with no bed it lies flat where it stands.
 */
const makeSet = (): { set: AgentSpriteSet; agent: NpcAgent; group: THREE.Group } => {
  const group = new THREE.Group()
  const set = new AgentSpriteSet(group, [])
  const agent = new NpcAgent({ id: 'sleeper', x: 0, z: 0, waynet: new Waynet(), species: 'human' })
  set.add(agent, 'idle', 'walk', 0.95, 1.55)
  return { set, agent, group }
}

/** Find the agent's slab (the sub-group added under the set's root). */
const slab = (root: THREE.Group): THREE.Group => root.children[0] as THREE.Group

describe('lie-down / get-up animation', () => {
  it('tips from upright to flat over time rather than snapping', () => {
    const { set, agent, group } = makeSet()
    agent.anim = 'idle'
    set.update(0.1)
    expect(slab(group).rotation.z).toBeCloseTo(0, 2) // upright

    agent.anim = 'sleep'
    set.update(0.1) // only just started lying down
    const early = slab(group).rotation.z
    expect(early).toBeGreaterThan(0)
    expect(early).toBeLessThan(1.4) // not flat yet — it eases over ~1.2s

    for (let i = 0; i < 40; i++) set.update(0.1) // let it settle
    expect(slab(group).rotation.z).toBeGreaterThan(1.4) // lying flat (~1.52)
  })

  it('reverses the tween on waking (getting up is lie-down backwards)', () => {
    const { set, agent, group } = makeSet()
    agent.anim = 'sleep'
    for (let i = 0; i < 40; i++) set.update(0.1)
    expect(slab(group).rotation.z).toBeGreaterThan(1.4)

    agent.anim = 'idle'
    set.update(0.1) // partway back up
    const mid = slab(group).rotation.z
    expect(mid).toBeLessThan(1.5)
    expect(mid).toBeGreaterThan(0)

    for (let i = 0; i < 40; i++) set.update(0.1)
    expect(slab(group).rotation.z).toBeCloseTo(0, 2) // back on its feet
  })

  it('lays a bedless sleeper flat on the ground where it stands', () => {
    const { set, agent, group } = makeSet()
    agent.x = 7
    agent.z = -3
    agent.anim = 'sleep'
    for (let i = 0; i < 40; i++) set.update(0.1)
    const g = slab(group)
    expect(Math.hypot(g.position.x - 7, g.position.z + 3)).toBeLessThan(0.5)
    expect(g.position.y).toBeLessThan(0.2) // on the floor, no bed to climb
  })

  it('climbs a nearby bed so the body ends up lying on the mattress', () => {
    const { set, agent, group } = makeSet()
    set.setSleepSpots([{ x: 0.4, z: 0, y: 0.58, r: 1.5 }])
    agent.anim = 'sleep'
    for (let i = 0; i < 40; i++) set.update(0.1)
    const g = slab(group)
    expect(g.position.y).toBeCloseTo(0.58, 1) // resting on the mattress top
  })
})
