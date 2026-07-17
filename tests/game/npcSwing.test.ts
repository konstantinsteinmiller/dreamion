// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { Waynet } from '@/game/ai/waynet'
import { NpcAgent } from '@/game/ai/agent'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { swingPose, GUARD_SHOULDER, SWING_MS } from '@/dream/swingAnim'

/**
 * The armed NPC's sword swing must be DRIVEN BY the shared `swingPose` model —
 * the same "animation brain" the third-person player uses (engine.ts) — so a
 * guard and the hero cut with identical timing and the two can never silently
 * drift apart. These tests reach into the rig the set builds and assert the
 * shoulder/wrist pivots track `swingPose` exactly, plus the guard-hold and the
 * strike-window trail envelope.
 */
const makeArmed = (): { set: AgentSpriteSet; agent: NpcAgent; slab: THREE.Group } => {
  const root = new THREE.Group()
  const set = new AgentSpriteSet(root, [])
  const agent = new NpcAgent({ id: 'duellist', x: 0, z: 0, waynet: new Waynet(), species: 'human' })
  set.add(agent, 'npc', 'npc-walk', 0.95, 1.55, 'npc-back', 'weapon-sword')
  set.setWeaponDrawn('duellist', true)
  return { set, agent, slab: root.children[0] as THREE.Group }
}

/** The sword-arm rig: shoulder pivot (first Group child of the slab) → hand pivot
 *  (first Group child of the shoulder). */
const rig = (slab: THREE.Group): { shoulder: THREE.Group; hand: THREE.Group } => {
  const shoulder = slab.children.find((c) => c.type === 'Group') as THREE.Group
  const hand = shoulder.children.find((c) => c.type === 'Group') as THREE.Group
  return { shoulder, hand }
}

/** The additive motion-crescent mesh (the only additively-blended child). */
const trail = (slab: THREE.Group): THREE.Mesh =>
  slab.children.find(
    (c) => (c as THREE.Mesh).material && ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).blending === THREE.AdditiveBlending
  ) as THREE.Mesh

describe('NPC sword swing — driven by the shared swingPose', () => {
  it('builds a shoulder→hand→blade rig for an armed humanoid', () => {
    const { slab } = makeArmed()
    const { shoulder, hand } = rig(slab)
    expect(shoulder).toBeInstanceOf(THREE.Group)
    expect(hand).toBeInstanceOf(THREE.Group)
    expect(trail(slab)).toBeInstanceOf(THREE.Mesh)
  })

  it('shoulder and wrist pivots track swingPose at every pinned progress', () => {
    const { set, slab } = makeArmed()
    const { shoulder, hand } = rig(slab)
    for (const t of [0, 0.18, 0.26, 0.42, 0.5, 0.6, 0.85]) {
      set.swingProgressOverride = t
      set.update(0.016)
      const pose = swingPose(t)
      // the rig consumes the shared model verbatim (no hand-mirror: the slab is a
      // real 3D object, so front/back facings mirror the cut on their own)
      expect(shoulder.rotation.z).toBeCloseTo(pose.shoulder, 5)
      expect(hand.rotation.z).toBeCloseTo(pose.wrist, 5)
    }
    set.swingProgressOverride = null
  })

  it('holds the GUARD pose (± a hair of idle sway) when drawn but not cutting', () => {
    const { set, slab } = makeArmed()
    const { shoulder } = rig(slab)
    set.swingProgressOverride = null // no swing pinned, weapon merely drawn
    set.update(0.016)
    expect(shoulder.rotation.z).toBeCloseTo(GUARD_SHOULDER, 1) // within the sway amplitude
    expect(Math.abs(shoulder.rotation.z - GUARD_SHOULDER)).toBeLessThan(0.1)
  })

  it('flashes the trail crescent only through the strike window', () => {
    const { set, slab } = makeArmed()
    const tr = trail(slab)
    set.swingProgressOverride = 0.0 // guard — no cut yet
    set.update(0.016)
    expect(tr.visible).toBe(false)
    set.swingProgressOverride = 0.48 // mid-strike — the money frames
    set.update(0.016)
    expect(tr.visible).toBe(true)
    expect((tr.material as THREE.MeshBasicMaterial).opacity).toBeGreaterThan(0.3)
    set.swingProgressOverride = 0.9 // recovered — trail gone
    set.update(0.016)
    expect(tr.visible).toBe(false)
    set.swingProgressOverride = null
  })

  it('a real swing (no override) plays out over ~SWING_MS on the shared clock', () => {
    const { set, agent, slab } = makeArmed()
    const { shoulder } = rig(slab)
    set.react('duellist', 'attack') // s.swing = 1 → progress runs 0→1
    // half a swing in: mid-arc, well away from guard (the strike is underway)
    let elapsed = 0
    while (elapsed < SWING_MS / 2 / 1000) { set.update(1 / 60); elapsed += 1 / 60 }
    expect(Math.abs(shoulder.rotation.z - GUARD_SHOULDER)).toBeGreaterThan(0.3)
    // let the rest of the swing (plus a margin) elapse → back to guard
    while (elapsed < (SWING_MS / 1000) + 0.2) { set.update(1 / 60); elapsed += 1 / 60 }
    expect(shoulder.rotation.z).toBeCloseTo(GUARD_SHOULDER, 1)
    void agent
  })
})
