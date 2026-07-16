// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildMageTower, towerGeom, exitAngleAt } from '@/dream/towerKit'
import { surfaceHeightAt, ceilingHeightAt, type Aabb, type WalkSurface } from '@/dream/worldKit'

/**
 * The mage tower's floors are AABB approximations of round discs sitting next to
 * an AABB approximation of a round spiral. That is exactly the kind of geometry
 * where "looks right in the editor" and "the player falls through" diverge, so
 * the walk-surface math is pinned down here rather than eyeballed.
 *
 * The player model these numbers must satisfy (src/dream/player.ts):
 *   PLAYER_HEIGHT 1.8 · PLAYER_RADIUS 0.38 · surfaceHeightAt stepUp 0.45
 */

const STEP_UP = 0.45
const PLAYER_HEIGHT = 1.8
/** Furthest the player's centre can get from the tower axis while standing on a
 *  floor disc: rim rail at rIn-0.10, half-thickness 0.07, PLAYER_RADIUS 0.38. */
const R_STAND = 3.35 - 0.1 - 0.07 - 0.38

const CX = 18
const CZ = 2

const build = (opts = {}): { colliders: Aabb[]; surfaces: WalkSurface[]; res: ReturnType<typeof buildMageTower> } => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const surfaces: WalkSurface[] = []
  const res = buildMageTower(group, colliders, surfaces, CX, CZ, opts)
  return { colliders, surfaces, res }
}

const at = (r: number, a: number): [number, number] => [CX + Math.cos(a) * r, CZ + Math.sin(a) * r]

describe('towerKit: geometry defaults reproduce the original gauntlet tower', () => {
  it('derives the same radii/heights the extracted literals had', () => {
    const g = towerGeom()
    expect(g.R).toBe(5.5)
    expect(g.rRamp).toBeCloseTo(4.3, 6) // R - wallThick/2 - halfW
    expect(g.halfW).toBeCloseTo(0.95, 6)
    expect(g.rIn).toBeCloseTo(3.35, 6)
    expect(g.yTop).toBe(9.5)
    expect(g.revs).toBe(1.75)
    expect(g.doorA).toBeCloseTo(Math.PI, 6)
    expect(g.floorYs).toEqual([3, 6])
  })

  it('exitAngleAt is the storey formula the old landings used', () => {
    const g = towerGeom()
    for (const y of [3, 6, 9.5]) {
      expect(exitAngleAt(y, g)).toBeCloseTo(g.theta0 + ((y - g.yBase) / (g.yTop - g.yBase)) * g.dTheta, 9)
    }
  })

  it('the legacy 5-argument call still builds', () => {
    const { res } = build()
    expect(res).toEqual({ floorYs: [3, 6], deckY: 9.5, doorA: Math.PI })
  })

  it('honours every opt (no baked-in literals)', () => {
    const { res } = build({ doorA: 0, floorYs: [2.5, 5, 7.5], yTop: 10, R: 6 })
    expect(res.doorA).toBe(0)
    expect(res.floorYs).toEqual([2.5, 5, 7.5])
    expect(res.deckY).toBe(10)
    expect(towerGeom({ R: 6 }).rIn).toBeCloseTo(3.85, 6)
  })

  it('drops floor heights that would collide with the ground or the deck', () => {
    const { res } = build({ floorYs: [0.5, 3, 9.4] })
    expect(res.floorYs).toEqual([3])
  })
})

describe('towerKit: the spiral is climbable from the ground to the deck', () => {
  const { surfaces } = build()
  const g = towerGeom()

  it('never drops the walker: 0 -> deck in one continuous climb', () => {
    let feetY = 0
    let worstStep = 0
    const N = 600
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const a = g.theta0 + t * g.dTheta
      const expected = g.yBase + t * (g.yTop - g.yBase)
      const [x, z] = at(g.rRamp, a)
      const h = surfaceHeightAt(surfaces, x, z, feetY, STEP_UP)
      // a hole in the ramp would read as "fell back to the base plane"
      expect(h, `fell through at t=${t.toFixed(3)} (expected ~${expected.toFixed(2)})`).toBeGreaterThan(expected - 0.2)
      worstStep = Math.max(worstStep, h - feetY)
      feetY = h
    }
    expect(worstStep).toBeLessThan(STEP_UP)
    expect(feetY).toBeCloseTo(g.yTop, 1)
  })
})

describe('towerKit: every storey has a real floor you cannot fall through', () => {
  const { surfaces } = build()
  const g = towerGeom()
  const levels = [...g.floorYs, g.deckY]

  it.each(levels)('floor y=%s is solid across the whole standable disc', (floorY) => {
    // STANDABLE = inside the rim rail: rail ring at rIn-0.10, 0.07 half-thickness,
    // PLAYER_RADIUS 0.38 => the player's centre can never exceed ~2.80.
    for (let ri = 0; ri <= 14; ri++) {
      const r = 0.6 + (ri / 14) * (R_STAND - 0.6)
      for (let ai = 0; ai < 48; ai++) {
        const a = (ai / 48) * Math.PI * 2
        const [x, z] = at(r, a)
        const h = surfaceHeightAt(surfaces, x, z, floorY, STEP_UP)
        expect(h, `hole at r=${r.toFixed(2)} a=${a.toFixed(2)} on floor ${floorY}`).toBeCloseTo(floorY, 5)
      }
    }
  })

  it('no ramp surface reaches into the standable disc (floors are never jittered by the spiral)', () => {
    // The ramp's WalkSurfaces are AABBs of width-inflated quads, so they bleed
    // INWARD past the void radius (rIn 3.35 -> ~3.00). That slop is load-bearing:
    // it is what makes the disc/ramp handoff gapless. But it must stay outside
    // the area the rim rail actually lets the player stand in, or a turn of the
    // spiral at some unrelated height would fight the floor underfoot.
    const storeys = [...g.floorYs, g.deckY]
    const ramp = surfaces.filter((s) => !(s.yAt0 === s.yAt1 && storeys.includes(s.yAt0)))
    let minR = Infinity
    for (const s of ramp) {
      const nx = Math.min(s.x1, Math.max(s.x0, CX))
      const nz = Math.min(s.z1, Math.max(s.z0, CZ))
      minR = Math.min(minR, Math.hypot(nx - CX, nz - CZ))
    }
    expect(minR).toBeGreaterThan(R_STAND)
    expect(minR).toBeLessThan(g.rIn) // ...and still laps the disc: no gap between them
  })

  it('a floor disc never steals the ground floor: standing at y=0 stays at y=0', () => {
    for (let ri = 0; ri <= 10; ri++) {
      const r = (ri / 10) * R_STAND
      for (let ai = 0; ai < 24; ai++) {
        const [x, z] = at(r, (ai / 24) * Math.PI * 2)
        expect(surfaceHeightAt(surfaces, x, z, 0, STEP_UP)).toBe(0)
      }
    }
  })

  it('storeys are far enough apart that stepUp can never bridge two of them', () => {
    const ys = [0, ...g.floorYs, g.deckY]
    for (let i = 1; i < ys.length; i++) expect(ys[i]! - ys[i - 1]!).toBeGreaterThan(STEP_UP * 4)
  })
})

describe('towerKit: the exit is logical — the ramp meets its floor at equal height', () => {
  const { surfaces } = build()
  const g = towerGeom()

  it.each(g.floorYs)('you can step off the ramp onto floor y=%s', (floorY) => {
    const a = exitAngleAt(floorY, g)
    // walk radially inward across the handoff: ramp centre-line -> disc interior.
    // The height must stay within a step the whole way and never fall to 0.
    let prev = floorY
    for (let ri = 0; ri <= 30; ri++) {
      const r = g.rRamp - (ri / 30) * (g.rRamp - 1.2)
      const [x, z] = at(r, a)
      const h = surfaceHeightAt(surfaces, x, z, prev, STEP_UP)
      expect(h, `gap in the handoff at r=${r.toFixed(2)}`).toBeGreaterThan(floorY - 0.5)
      expect(Math.abs(h - prev)).toBeLessThan(STEP_UP)
      prev = h
    }
    expect(prev).toBeCloseTo(floorY, 5) // ended up on the disc
  })

  it.each(g.floorYs)('the rim rail is OPEN at floor %s exit and closed elsewhere', (floorY) => {
    const { colliders } = build()
    const exitA = exitAngleAt(floorY, g)
    const blocksAt = (a: number): boolean => {
      const [x, z] = at(g.rIn - 0.1, a)
      return colliders.some(
        (c) => c.y0 === floorY && x > c.x0 - 0.2 && x < c.x1 + 0.2 && z > c.z0 - 0.2 && z < c.z1 + 0.2
      )
    }
    expect(blocksAt(exitA), 'exit is fenced off — player locked out of their floor').toBe(false)
    // ...but the rest of the rim is guarded (sample the opposite side)
    expect(blocksAt(exitA + Math.PI)).toBe(true)
  })
})

describe('towerKit: railings and headroom', () => {
  const { colliders, surfaces } = build()
  const g = towerGeom()

  it('every rim-rail collider is height-aware (a full-height ring would seal the tower)', () => {
    const rimRing = colliders.filter((c) => {
      const r = Math.hypot((c.x0 + c.x1) / 2 - CX, (c.z0 + c.z1) / 2 - CZ)
      return r > g.rIn - 0.6 && r < g.rIn + 0.2
    })
    expect(rimRing.length).toBeGreaterThan(0)
    for (const c of rimRing) {
      expect(c.y0, `full-height collider at the rim would block the ground floor: ${JSON.stringify(c)}`).toBeDefined()
      expect(c.y1! - c.y0!).toBeCloseTo(1.0, 5)
    }
    // and none of them reaches down to the ground floor
    for (const c of rimRing) expect(c.y0!).toBeGreaterThanOrEqual(g.floorYs[0]!)
  })

  it('the central column keeps its full-height collider', () => {
    const colBox = colliders.find((c) => Math.abs(c.x0 - (CX - 0.55)) < 1e-6 && Math.abs(c.z0 - (CZ - 0.55)) < 1e-6)
    expect(colBox).toBeDefined()
    expect(colBox!.y0).toBeUndefined()
  })

  it('every storey clears the player head-height with room to jump', () => {
    for (const [feet, ceil] of [[0, 3], [3, 6], [6, 9.5]] as Array<[number, number]>) {
      const [x, z] = at(2.4, 0.7)
      expect(ceilingHeightAt(surfaces, x, z, feet)).toBeCloseTo(ceil, 5)
      expect(ceil - feet).toBeGreaterThan(PLAYER_HEIGHT)
    }
    // nothing overhead on the open deck
    const [dx, dz] = at(2.4, 0.7)
    expect(ceilingHeightAt(surfaces, dx, dz, 9.5)).toBe(Infinity)
  })

  it('no floor disc hangs over the ramp corridor (the old square-deck head-cap bug)', () => {
    // A square AABB deck inscribed the void badly: its corners reached into the
    // ramp annulus, so ceilingHeightAt saw a floor over the ramp and slammed
    // jumping players down. Disc strips must stay clear of the centre-line.
    const flatAtStorey = surfaces.filter((s) => s.yAt0 === s.yAt1 && [...g.floorYs, g.deckY].includes(s.yAt0))
    for (let ai = 0; ai < 90; ai++) {
      const [x, z] = at(g.rRamp, (ai / 90) * Math.PI * 2)
      const covering = flatAtStorey.filter((s) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1)
      expect(covering, `a floor disc overhangs the ramp centre-line at angle ${ai}`).toHaveLength(0)
    }
  })
})
