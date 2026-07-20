// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { RICH_PROPS } from '@/dream/g2props/rich'
import { liftPartsY } from '@/game/systems/levelEditor'
import { surfaceHeightAt, ceilingHeightAt } from '@/dream/worldKit'
import type { Aabb } from '@/dream/worldKit'

/**
 * The two placeable RICH HOUSES are real buildings: hollow walls, an openable
 * front door, a staircase to a walkable second floor. All of that lives in
 * their `parts(ox, oz, rot)` layout — colliders + walk surfaces + door — which
 * `spawnPlacement` applies for fresh AND save-restored placements alike. These
 * tests walk the layout the way the player physics does.
 */

const houseA = RICH_PROPS.find((p) => p.id === 'richHouseA')!
const houseB = RICH_PROPS.find((p) => p.id === 'richHouseB')!
const houseC = RICH_PROPS.find((p) => p.id === 'richHouseC')!
const houseD = RICH_PROPS.find((p) => p.id === 'richHouseD')!
const houseE = RICH_PROPS.find((p) => p.id === 'richHouseE')!
const houseF = RICH_PROPS.find((p) => p.id === 'richHouseF')!

/** Does any collider block a standing player (feet y0=0, head 1.8) at (x,z)? */
const blockedAt = (colliders: Aabb[], x: number, z: number, feetY = 0): boolean =>
  colliders.some((c) => {
    if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) return false
    if (c.y0 !== undefined && c.y1 !== undefined && (c.y1 <= feetY + 0.05 || c.y0 >= feetY + 1.8)) return false
    return true
  })

describe('rich houses are structural placements with a full layout', () => {
  it('all six houses declare parts() and an openable, lockable door', () => {
    for (const h of [houseA, houseB, houseC, houseD, houseE, houseF]) {
      expect(h.structural).toBe(true)
      const parts = h.parts!(0, 0, 0)
      expect(parts.colliders.length).toBeGreaterThan(8)
      // ground + stair ramp + floor2 + landing (house C adds the loggia floor)
      expect(parts.surfaces.length).toBe(h === houseC ? 5 : 4)
      expect(parts.door).toBeDefined()
      expect(parts.door!.hinges.map((x) => x.name).sort()).toEqual(['leafL', 'leafR'])
      expect(parts.door!.lockable).toBe(true)
      // the closed-door collider blocks the doorway the interact point fronts
      const d = parts.door!
      expect(d.x).toBeGreaterThan(d.aabb.x0 - 0.5)
      expect(d.x).toBeLessThan(d.aabb.x1 + 0.5)
    }
  })

  it('house A: doorway is open (no wall collider), walls block, stairs climb to the gallery', () => {
    const parts = houseA.parts!(0, 0, 0)
    const C = parts.colliders
    // through the door line (x=0) the wall colliders leave a gap …
    expect(blockedAt(C, 0, 3.6)).toBe(false)
    // … while the piers both sides and the back/side walls block
    expect(blockedAt(C, 2, 3.6)).toBe(true)
    expect(blockedAt(C, -2, 3.6)).toBe(true)
    expect(blockedAt(C, 0, -3.6)).toBe(true)
    expect(blockedAt(C, 4.2, 0)).toBe(true)
    // ground floor inside ≈ 0.05
    expect(surfaceHeightAt(parts.surfaces, 0, 0, 0.1)).toBeCloseTo(0.05, 2)
    // climbing the stair: mid-run height between floors, top = second floor
    const mid = surfaceHeightAt(parts.surfaces, 3.3, 0.4, 1.8)
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.2)
    expect(surfaceHeightAt(parts.surfaces, 3.3, -2.6, 3.2)).toBeCloseTo(3.3, 2) // landing
    expect(surfaceHeightAt(parts.surfaces, -1.5, 0, 3.2)).toBeCloseTo(3.3, 2) // gallery floor
    // the second floor is a ceiling over the parlour (head-clip guard works)
    expect(ceilingHeightAt(parts.surfaces, -1.5, 0, 0.05)).toBeCloseTo(3.3, 2)
    // the stairwell balustrade seals the well but the gallery stays reachable
    expect(blockedAt(C, 2.56, 0)).toBe(true) // ground floor, at the rail line
    expect(blockedAt(C, 2.56, -2.6, 3.3)).toBe(false) // landing→gallery passage
  })

  it('house B: door gap open, tower nook and wing block, west stair climbs', () => {
    const parts = houseB.parts!(0, 0, 0)
    const C = parts.colliders
    expect(blockedAt(C, -1.7, 3.3)).toBe(false) // the doorway
    expect(blockedAt(C, 0.5, 3.3)).toBe(true) // front pier east of it
    expect(blockedAt(C, 3.05, 2.3)).toBe(true) // corner tower
    expect(blockedAt(C, -4.8, 0.4)).toBe(true) // side wing
    expect(surfaceHeightAt(parts.surfaces, -0.8, 0, 0.1)).toBeCloseTo(0.05, 2)
    const mid = surfaceHeightAt(parts.surfaces, -3.1, 0.05, 1.8)
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.3)
    expect(surfaceHeightAt(parts.surfaces, 0.5, 0, 3.2)).toBeCloseTo(3.3, 2) // second floor
  })

  it('house C: recessed doorway open, loggia columns and returns block, east stair climbs', () => {
    const parts = houseC.parts!(0, 0, 0)
    const C = parts.colliders
    expect(blockedAt(C, 0, 2.1)).toBe(false) // through the recessed door line
    expect(blockedAt(C, 1.3, 2.1)).toBe(true) // door-wall pier E
    expect(blockedAt(C, -1.3, 2.1)).toBe(true) // door-wall pier W
    expect(blockedAt(C, 0.65, 3.24)).toBe(true) // loggia column
    expect(blockedAt(C, 1.85, 2.7)).toBe(true) // loggia return wall
    expect(blockedAt(C, 3, 3.25)).toBe(true) // front pier
    expect(blockedAt(C, 0, -3.25)).toBe(true) // back wall
    expect(surfaceHeightAt(parts.surfaces, 0, 0, 0.1)).toBeCloseTo(0.05, 2) // hall floor
    expect(surfaceHeightAt(parts.surfaces, 0, 3.2, 0.1)).toBeCloseTo(0.05, 2) // loggia floor
    const mid = surfaceHeightAt(parts.surfaces, 3.7, 0.14, 1.8) // stair mid-run
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.2)
    expect(surfaceHeightAt(parts.surfaces, 3.7, -2.5, 3.2)).toBeCloseTo(3.3, 2) // landing
    expect(surfaceHeightAt(parts.surfaces, -1.5, 0, 3.2)).toBeCloseTo(3.3, 2) // gallery floor
    expect(ceilingHeightAt(parts.surfaces, -1.5, 0, 0.05)).toBeCloseTo(3.3, 2)
    expect(blockedAt(C, 2.94, 0)).toBe(true) // stair balustrade seals the well
    expect(blockedAt(C, 2.94, -2.5, 3.3)).toBe(false) // landing→gallery passage
  })

  it('house D: portal doorway open, walls block, west stair climbs to the gallery', () => {
    const parts = houseD.parts!(0, 0, 0)
    const C = parts.colliders
    expect(blockedAt(C, 0, 4.15)).toBe(false) // the doorway
    expect(blockedAt(C, 2, 4.15)).toBe(true) // front pier E
    expect(blockedAt(C, -2, 4.15)).toBe(true) // front pier W
    expect(blockedAt(C, 0, -4.15)).toBe(true) // back wall
    expect(blockedAt(C, 3.3, 0)).toBe(true) // east wall
    expect(surfaceHeightAt(parts.surfaces, 0.5, 0, 0.1)).toBeCloseTo(0.05, 2)
    const mid = surfaceHeightAt(parts.surfaces, -2.46, -0.6, 1.8) // stair mid-run
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.2)
    expect(surfaceHeightAt(parts.surfaces, -2.5, -3.3, 3.2)).toBeCloseTo(3.3, 2) // landing
    expect(surfaceHeightAt(parts.surfaces, 0.5, 0, 3.2)).toBeCloseTo(3.3, 2) // second floor
    expect(ceilingHeightAt(parts.surfaces, 0.5, 0, 0.05)).toBeCloseTo(3.3, 2)
    expect(blockedAt(C, -1.81, 0)).toBe(true) // stair balustrade seals the well
    expect(blockedAt(C, -1.81, -3.3, 3.3)).toBe(false) // landing→gallery passage
  })

  it('house E: centre doorway open, walls block, east stair climbs to the gallery', () => {
    const parts = houseE.parts!(0, 0, 0)
    const C = parts.colliders
    expect(blockedAt(C, 0, 3.65)).toBe(false) // the doorway
    expect(blockedAt(C, 2, 3.65)).toBe(true) // front pier E
    expect(blockedAt(C, -2, 3.65)).toBe(true) // front pier W
    expect(blockedAt(C, 0, -3.65)).toBe(true) // back wall
    expect(blockedAt(C, 4.3, 0)).toBe(true) // east wall
    expect(surfaceHeightAt(parts.surfaces, 0, 0, 0.1)).toBeCloseTo(0.05, 2)
    const mid = surfaceHeightAt(parts.surfaces, 3.4, -0.04, 1.8) // stair mid-run
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.2)
    expect(surfaceHeightAt(parts.surfaces, 3.4, -2.7, 3.2)).toBeCloseTo(3.3, 2) // landing
    expect(surfaceHeightAt(parts.surfaces, -1.5, 0, 3.2)).toBeCloseTo(3.3, 2) // gallery floor
    expect(ceilingHeightAt(parts.surfaces, -1.5, 0, 0.05)).toBeCloseTo(3.3, 2)
    expect(blockedAt(C, 2.64, 0)).toBe(true) // stair balustrade seals the well
    expect(blockedAt(C, 2.64, -2.7, 3.3)).toBe(false) // landing→gallery passage
  })

  it('house F: portal open, tower walls block, west stair climbs to the gallery', () => {
    const parts = houseF.parts!(0, 0, 0)
    const C = parts.colliders
    expect(blockedAt(C, 0, 3.4)).toBe(false) // the doorway
    expect(blockedAt(C, 2, 3.4)).toBe(true) // front pier E
    expect(blockedAt(C, -2, 3.4)).toBe(true) // front pier W
    expect(blockedAt(C, 0, -3.4)).toBe(true) // back wall
    expect(blockedAt(C, 3.4, 0)).toBe(true) // east wall
    expect(surfaceHeightAt(parts.surfaces, 0.5, 0, 0.1)).toBeCloseTo(0.05, 2)
    const mid = surfaceHeightAt(parts.surfaces, -2.5, -0.2, 1.8) // stair mid-run
    expect(mid).toBeGreaterThan(1.2)
    expect(mid).toBeLessThan(2.2)
    expect(surfaceHeightAt(parts.surfaces, -2.5, -2.8, 3.2)).toBeCloseTo(3.3, 2) // landing
    expect(surfaceHeightAt(parts.surfaces, 0.5, 0, 3.2)).toBeCloseTo(3.3, 2) // second floor
    expect(ceilingHeightAt(parts.surfaces, 0.5, 0, 0.05)).toBeCloseTo(3.3, 2)
    expect(blockedAt(C, -1.86, 0)).toBe(true) // stair balustrade seals the well
    expect(blockedAt(C, -1.86, -2.8, 3.3)).toBe(false) // landing→gallery passage
  })

  it('rotating a placement carries the door and the floors with it', () => {
    const rot = Math.PI / 2
    const parts = houseA.parts!(10, -20, rot)
    // local door (0, 3.65) → rot +90°: x' = ox + lz·sin, z' = oz + lz·cos = oz
    expect(parts.door!.x).toBeCloseTo(13.65, 2)
    expect(parts.door!.z).toBeCloseTo(-20, 2)
    // the doorway gap survives rotation (walk line now along x)
    expect(blockedAt(parts.colliders, 13.6, -20)).toBe(false)
    expect(blockedAt(parts.colliders, 13.6, -18)).toBe(true) // pier
    // upstairs still upstairs
    expect(surfaceHeightAt(parts.surfaces, 10, -18.5, 3.2)).toBeCloseTo(3.3, 2)
  })

  it('the built meshes carry the named door hinge pivots', () => {
    for (const h of [houseA, houseB, houseC, houseD, houseE, houseF]) {
      const node = h.build()
      const names: string[] = []
      node.traverse((o) => { if (o.userData.doorHinge) names.push(o.userData.doorHinge as string) })
      expect(names.sort()).toEqual(['leafL', 'leafR'])
    }
  })
})

describe('elevated placements (desc.y > 0, e.g. the rich plateau) lift parts() with them', () => {
  // Regression: a rich house placed ON THE RICH PLATEAU (y=6) was un-enterable —
  // parts() is authored at ground y=0, so the over-door header (y 2.35..7.3
  // absolute) hung exactly at body height in the OPEN doorway while the closed-
  // door blocker (y 0..2.4) sank below the plateau and never blocked at all.
  it('liftPartsY raises y-ranged colliders, surfaces and the door blocker; walls stay full-height', () => {
    for (const [h, doorLX, doorLZ] of [[houseA, 0, 3.6], [houseB, -1.7, 3.3]] as const) {
      const parts = liftPartsY(h.parts!(0, 0, 0), 6)
      // interior floor rides up to the plateau
      expect(surfaceHeightAt(parts.surfaces, doorLX === 0 ? 0 : -0.8, 0, 6.1)).toBeCloseTo(6.05, 2)
      // the doorway is walkable for a player standing on the plateau (no header
      // at body height — the invisible-wall bug), while the piers still block
      expect(blockedAt(parts.colliders, doorLX, doorLZ, 6)).toBe(false)
      expect(blockedAt(parts.colliders, doorLX + 1.6, doorLZ, 6)).toBe(true)
      // the closed-door blocker rides up with the house
      expect(parts.door!.aabb.y0).toBeCloseTo(6, 5)
      expect(parts.door!.aabb.y1).toBeGreaterThan(8)
      // the over-door header starts above the lifted doorway, not at 2.35
      const header = parts.colliders.find((c) => c.y0 !== undefined && c.y0 > 8 && c.x0 < doorLX && c.x1 > doorLX)
      expect(header).toBeDefined()
    }
  })

  it('py = 0 is a no-op', () => {
    const a = houseA.parts!(0, 0, 0)
    const b = liftPartsY(houseA.parts!(0, 0, 0), 0)
    expect(b.door!.aabb).toEqual(a.door!.aabb)
    expect(b.surfaces).toEqual(a.surfaces)
  })
})
