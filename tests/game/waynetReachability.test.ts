// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { buildDreamisWorld, buildDreamisWaynet } from '@/dream/dreamisWorld'
import { surfaceHeightAt, type Aabb } from '@/dream/worldKit'

/**
 * Every waynet waypoint must be REACHABLE: agents advance a path node only
 * when within 0.18 of it, while the collision solver holds their 0.3-radius
 * circle off every collider face — so a node inside (or within 0.48 of) a
 * collider can never be "arrived at" and every NPC routed through it walks in
 * place against the prop forever.
 *
 * This is exactly how Warden Ksenia got stuck ON the plaza fountain: the
 * fountain was rebuilt bigger and its rim collider swallowed the FOUNTAIN
 * waypoint. `validateWorld` can't see this class of bug (a nav node is not a
 * collider), so it gets its own guard.
 *
 * ELEVATED nodes (the rich-plateau chain at deck y 6, the grand-stair node on
 * the ramp): each node's height comes from the world's own WalkSurfaces, and
 * colliders are filtered per node with Agent.resolveCollision's height rule —
 * a y-ranged collider only blocks when it overlaps the agent's body
 * [y+0.05, y+1.7]. That is what lets the plateau's core/parapet colliders
 * coexist with the deck nodes standing on top of them.
 */

const AGENT_R = 0.3
const ADVANCE = 0.18
const CLEAR = AGENT_R + ADVANCE

// the guild's upstairs chain lives on the mezzanine (y 3.9) INSIDE the hall,
// where full-height ground-floor furniture colliders sit directly below the
// gallery — the strict height rule can't model that interior, so it keeps its
// historical exemption
const ELEVATED_INTERIOR = /^GD_/

const distToBox = (x: number, z: number, c: Aabb): number => {
  const dx = Math.max(c.x0 - x, 0, x - c.x1)
  const dz = Math.max(c.z0 - z, 0, z - c.z1)
  return Math.hypot(dx, dz)
}

describe('town waynet reachability', () => {
  const world = buildDreamisWorld()
  const net = buildDreamisWaynet()
  const wps = [...(net as unknown as { wps: Map<string, { name: string; x: number; z: number }> }).wps.values()]
  // a node's standing height: the topmost walk surface under it (ground = 0).
  // feetY=100 asks for the highest surface, which is where a routed agent ends
  // up after climbing the chain.
  const nodeY = (x: number, z: number): number => surfaceHeightAt(world.surfaces, x, z, 100)

  it('every waypoint keeps agent-radius + advance-tolerance clearance at its own height', () => {
    expect(wps.length).toBeGreaterThan(20)
    const stuck: string[] = []
    for (const wp of wps) {
      if (ELEVATED_INTERIOR.test(wp.name)) continue
      const y = nodeY(wp.x, wp.z)
      for (const c of world.colliders) {
        // Agent.resolveCollision's height rule (agent body = [y+0.05, y+1.7])
        if (c.y0 !== undefined && c.y1 !== undefined && (c.y1 <= y + 0.05 || c.y0 >= y + 1.7)) continue
        const d = distToBox(wp.x, wp.z, c)
        if (d < CLEAR) {
          stuck.push(`${wp.name} (${wp.x},${wp.z} @y${y.toFixed(1)}) is ${d.toFixed(2)} from collider (${c.x0.toFixed(1)},${c.z0.toFixed(1)})..(${c.x1.toFixed(1)},${c.z1.toFixed(1)}) — unreachable, agents will jam`)
          break
        }
      }
    }
    expect(stuck, stuck.join('\n')).toEqual([])
  })

  it('the rich-plateau chain actually climbs: hole at ground, stairs mid-height, deck at y 6', () => {
    const at = (name: string): { x: number; z: number } => {
      const wp = wps.find((w) => w.name === name)
      expect(wp, `waypoint ${name} missing`).toBeTruthy()
      return wp!
    }
    const h = (name: string): number => { const p = at(name); return nodeY(p.x, p.z) }
    expect(h('RICH_HOLE')).toBe(0) // town side of the wall hole
    expect(h('RICH_STAIRS')).toBeCloseTo(3, 1) // the mid landing
    expect(h('RICH_TOP')).toBe(6) // the deck lip at the stair head
    expect(h('RICH')).toBe(6) // the promenade
    expect(h('CASTLE_WP')).toBe(6) // the castle gate
  })

  it('the grand stair ramp is continuous — no step over the 0.45 step-up limit', () => {
    // walk the centreline z = −36 from the hole (x 40) onto the deck (x 53):
    // each 0.25 m stride must stay within the engine's stepUp so an agent
    // (and the player) can actually ride surfaceHeightAt to the top
    let y = surfaceHeightAt(world.surfaces, 40, -36, 0)
    for (let x = 40; x <= 53; x += 0.25) {
      const next = surfaceHeightAt(world.surfaces, x, -36, y)
      expect(next - y, `step at x=${x} jumps ${(next - y).toFixed(2)}`).toBeLessThanOrEqual(0.45)
      y = next
    }
    expect(y).toBe(6) // arrived on the deck
  })
})
