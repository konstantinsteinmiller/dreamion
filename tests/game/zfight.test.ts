// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildDreamisWorld } from '@/dream/dreamisWorld'
import { buildDungeonWorld } from '@/dream/dungeonWorld'
import type { DreamWorld } from '@/dream/worldKit'

/**
 * Z-FIGHTING — coplanar, same-facing surfaces.
 *
 * Two faces at exactly the same coordinate have no depth ordering, so which one
 * draws is decided per-pixel by float noise and flips as the camera moves: the
 * dithered checkerboard the player sees on a wall. This is NOT a precision
 * problem — the depth buffer is 24-bit (sub-millimetre at 20 m). Raising `near`
 * or enabling a logarithmic depth buffer cannot help, because the planes are
 * genuinely identical. The only cures are to interpenetrate the volumes or to
 * separate them (see `SKIN` in worldKit.ts).
 *
 * This test walks the real built worlds and fails on any pair that would fight.
 *
 * ── What counts as a fight ──
 * • SAME-FACING only (`min≈min` or `max≈max`). `min≈max` is a stacked join — a
 *   wall standing ON the ground — where the touching faces point away from each
 *   other and are both culled or hidden. Those are everywhere and are fine.
 * • Both meshes must be SOLID on the axis. A zero-thickness plane has min==max,
 *   so it matches every join and floods the report with noise.
 * • VERTICAL faces (x/z) only. A shared horizontal face is nearly always two
 *   wall tops meeting under a roof, which no camera can see.
 * • Opaque only. Decals opt out of depth with `depthWrite:false` + `renderOrder`,
 *   which is the correct fix for a surface that is MEANT to be coplanar.
 * • A minimum overlap area — a fight you cannot see is not a bug worth failing on.
 * • At least one box must be THIN on the shared axis. Two thick structural walls
 *   sharing an outer face is the dungeon's `wall()` closing a corner: it pads
 *   every wall by +1 m so perpendicular runs overlap, which puts their shared
 *   face out in the solid rock OUTSIDE the room where no camera can ever be.
 *   That alone accounted for 450 of 604 raw hits. Every fight the player can
 *   actually see is a thin decorative overlay — a strap, a beam, a panel — laid
 *   flush against the surface it decorates.
 */

interface Box { name: string; min: number[]; max: number[] }

const collect = (w: DreamWorld): Box[] => {
  const out: Box[] = []
  w.group.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.geometry) return
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshBasicMaterial
    if (!mat || mat.transparent || mat.depthWrite === false) return
    const nm = (mat.map?.userData?.assetName as string) ?? `flat#${mat.color?.getHexString?.() ?? '?'}`
    // cross-sprites (trees/grass) and NPC/monster slabs are crossed or
    // depth-separated planes that share an AABB — they never fight
    if (/^(pine|tree-oak|grass|cave-mushroom|mushroom-|herb-plant|berry-bush|plant-|npc-|monster-|item-|fire)/.test(nm)) return
    o.updateWorldMatrix(true, false)
    m.geometry.computeBoundingBox()
    const bb = m.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)
    out.push({ name: nm, min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] })
  })
  return out
}

const EPS = 0.0025 // "the same plane" — well under SKIN (6 mm), well over float noise
const MIN_AREA = 0.4 // m² of shared face before it is worth failing on
/** Above this, a box is STRUCTURE (a wall), not an overlay — see the header. */
const THIN = 0.5
const AX = ['x', 'y', 'z']

const fights = (items: Box[]): string[] => {
  const out: string[] = []
  const th = (b: Box, a: number): number => b.max[a]! - b.min[a]!
  for (const a of [0, 2]) { // x and z only — vertical faces
    // bucket by rounded face coordinate so this stays near-linear on 7k meshes
    const buckets = new Map<number, number[]>()
    items.forEach((it, i) => {
      for (const v of [it.min[a]!, it.max[a]!]) {
        const k = Math.round(v / 0.005)
        for (const kk of [k - 1, k, k + 1]) buckets.set(kk, [...(buckets.get(kk) ?? []), i])
      }
    })
    const seen = new Set<string>()
    for (const arr of buckets.values()) {
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const ia = arr[i]!, ib = arr[j]!
        const key = `${ia}:${ib}:${a}`
        if (seen.has(key)) continue
        seen.add(key)
        const A = items[ia]!, B = items[ib]!
        const sameMin = Math.abs(A.min[a]! - B.min[a]!) < EPS
        if (!sameMin && !(Math.abs(A.max[a]! - B.max[a]!) < EPS)) continue
        if (th(A, a) < 0.02 || th(B, a) < 0.02) continue
        if (th(A, a) > THIN && th(B, a) > THIN) continue // wall meeting wall at a corner
        const o1 = (a + 1) % 3, o2 = (a + 2) % 3
        const ov1 = Math.min(A.max[o1]!, B.max[o1]!) - Math.max(A.min[o1]!, B.min[o1]!)
        const ov2 = Math.min(A.max[o2]!, B.max[o2]!) - Math.max(A.min[o2]!, B.min[o2]!)
        if (ov1 <= 0.05 || ov2 <= 0.05 || ov1 * ov2 < MIN_AREA) continue
        const at = (sameMin ? A.min[a]! : A.max[a]!).toFixed(2)
        out.push(`${A.name} | ${B.name} share a ${AX[a]}=${at} face over ${(ov1 * ov2).toFixed(2)}m²`)
      }
    }
  }
  return out
}

/**
 * HORIZONTAL (y) faces — the ceiling/floor equivalent of the pair check above.
 *
 * The vertical check skips horizontal faces on the grounds that a shared y-plane
 * is "nearly always two wall tops hidden under a roof". That is mostly true, but
 * NOT always: a ceiling underside and a floor top are both horizontal faces the
 * player looks straight at, and the user's z-fight screenshot was exactly one of
 * these — a moored ship's planked DECK (`furniture-wood`) laid flush on the HULL
 * rim (`wall-planks`), both tops at y=1.35, dithering across all 17 m².
 *
 * The discriminator that keeps this honest against the "wall tops under a roof"
 * noise (which is genuinely everywhere and unseeable):
 *  • Each mesh contributes horizontal faces classified by NORMAL DIRECTION —
 *    a box has an UP top and a DOWN bottom; a flat plane has the one face its
 *    rotation points. Only SAME-FACING faces can fight: an up face meeting a
 *    down face is a solid join whose two faces point away and are back-culled.
 *  • AXIS-ALIGNED only. A tilted mesh's AABB top/bottom are not real faces
 *    (the mountain terrain slabs are rotated detail — never a flat ceiling).
 *  • Above the GROUND band. Wall UNDER-sides all sit at y≈0 on their foundation,
 *    buried and unseeable; a looked-at ceiling/elevated floor is well above.
 *  • EXACTLY ONE THIN. The real fault is a thin decorative PLATE lying flush on
 *    a thick structural VOLUME (deck on hull, floor slab on a wall/beam top).
 *    Two THICK boxes sharing a face is the structural corner join the vertical
 *    check already excuses; two THIN plates meeting is a stair's turned treads
 *    (e.g. the mage tower's) — a seam, not a plane the player stares at.
 */
interface Face { name: string; y: number; dir: number; thin: boolean; x0: number; x1: number; z0: number; z1: number }

const _up = new THREE.Vector3()
const _n = new THREE.Vector3()
const _q = new THREE.Quaternion()

const collectFaces = (w: DreamWorld): Face[] => {
  const out: Face[] = []
  w.group.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.geometry) return
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshBasicMaterial
    if (!mat || mat.transparent || mat.depthWrite === false) return
    const nm = (mat.map?.userData?.assetName as string) ?? `flat#${mat.color?.getHexString?.() ?? '?'}`
    // same cutout/slab exclusions as the pair check, plus the 2.5D world detail
    // (trees, crystals, bushes, terrain slabs) whose AABB caps are not real faces
    if (/^(pine|tree-oak|grass|cave-mushroom|mushroom-|herb-plant|berry-bush|plant-|npc-|monster-|item-|fire|dead-tree|crystal|bush|snow-rock)/.test(nm)) return
    o.updateWorldMatrix(true, false)
    o.getWorldQuaternion(_q)
    _up.set(0, 1, 0).applyQuaternion(_q)
    if (Math.abs(_up.y) < 0.99) return // tilted: AABB top/bottom aren't real horizontal faces
    m.geometry.computeBoundingBox()
    const bb = m.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)
    const thY = bb.max.y - bb.min.y
    if (thY < 0.02) { // a flat plane: one face, direction from its world normal
      _n.set(0, 0, 1).applyQuaternion(_q)
      if (Math.abs(_n.y) < 0.9) return // vertical plane, not a floor/ceiling
      out.push({ name: nm, y: (bb.min.y + bb.max.y) / 2, dir: Math.sign(_n.y), thin: true, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z })
    } else { // a box: an upward top face and a downward bottom face
      const thin = thY < THIN
      out.push({ name: nm, y: bb.max.y, dir: 1, thin, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z })
      out.push({ name: nm, y: bb.min.y, dir: -1, thin, x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z })
    }
  })
  return out
}

const GROUND = 0.5 // below this, a horizontal face is a floor/foundation, not a looked-at ceiling

const fightsH = (faces: Face[]): string[] => {
  const out: string[] = []
  const items = faces.filter((f) => Math.abs(f.y) > GROUND)
  const buckets = new Map<number, number[]>()
  items.forEach((it, i) => {
    const k = Math.round(it.y / 0.005)
    for (const kk of [k - 1, k, k + 1]) buckets.set(kk, [...(buckets.get(kk) ?? []), i])
  })
  const seen = new Set<string>()
  for (const arr of buckets.values()) {
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const ia = arr[i]!, ib = arr[j]!
      const key = ia < ib ? `${ia}:${ib}` : `${ib}:${ia}`
      if (seen.has(key)) continue
      seen.add(key)
      const A = items[ia]!, B = items[ib]!
      if (A.dir !== B.dir) continue // same-facing only
      if (Math.abs(A.y - B.y) > EPS) continue
      if (A.thin === B.thin) continue // exactly one thin plate on one thick base
      const ovx = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0)
      const ovz = Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0)
      if (ovx <= 0.05 || ovz <= 0.05 || ovx * ovz < MIN_AREA) continue
      out.push(`${A.name} | ${B.name} share a y=${A.y.toFixed(2)} face over ${(ovx * ovz).toFixed(2)}m²`)
    }
  }
  return out
}

/**
 * The town allowlist is now EMPTY — every pair that used to live here has been
 * traced to its construction and fixed. For the record, what they were:
 *  • The four `wood-dark` pairs were `addWardrobe`'s two door leaves: the code
 *    computed a per-leaf x/z offset (`ox`/`oz`) and then `void`ed it, so both
 *    recessed panels drew at the identical spot. Applying the offset splits them.
 *  • The two `wall-stone` pairs were the guild office annex's north wall, built
 *    `oW + t` wide so its ends stopped flush with the side walls' outer faces.
 *    Narrowing it to `oW` sinks its ends INTO the side walls (interpenetration).
 * Any NEW pair that appears here fails the test — which is the whole point.
 */
const KNOWN_TOWN: string[] = []

/**
 * Every FLAT GROUND OVERLAY must carry a depth bias.
 *
 * These are the decals — light pools, contact shadows, bog water, trap discs.
 * They are *meant* to be coplanar with the floor (lifting one leaves a visible
 * gap at a grazing angle), so the geometric rule above cannot apply to them and
 * the pair-check deliberately skips them. Their correct cure is `polygonOffset`.
 *
 * Skipping them is exactly how the street lanterns shipped broken: `lightPool`
 * sat at y=0.03 and the main street's paving is at *exactly* y=0.03, so every
 * lamp's glow fought the cobbles and nothing caught it. `depthWrite:false` does
 * not save you — a decal still depth-TESTS, and `LessEqualDepth` at equal depth
 * is a coin flip decided per-pixel by float noise.
 *
 * So: anything lying flat, transparent, that does not write depth, must bias.
 */
const decalsWithoutBias = (w: DreamWorld): string[] => {
  const bad: string[] = []
  w.group.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.geometry) return
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshBasicMaterial
    if (!mat || !mat.transparent || mat.depthWrite !== false) return
    o.updateWorldMatrix(true, false)
    // flat on the ground: the quad's normal points up, i.e. rotated -90° about x
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()))
    if (Math.abs(n.y) < 0.9) return // not a ground-plane sprite
    m.geometry.computeBoundingBox()
    const y = m.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld).min.y
    if (y > 3) return // an overhead glow, not a ground decal
    if (!mat.polygonOffset) {
      bad.push(`${mat.map?.userData?.assetName ?? `flat#${mat.color?.getHexString?.()}`} lies flat at y=${y.toFixed(2)} with no polygonOffset`)
    }
  })
  return [...new Set(bad)]
}

describe('no coplanar surfaces fight for the depth test', () => {
  it('every flat ground decal carries a depth bias (town)', () => {
    expect(decalsWithoutBias(buildDreamisWorld())).toEqual([])
  })

  it('every flat ground decal carries a depth bias (dungeon floors)', () => {
    const bad: string[] = []
    for (let f = 1; f <= 10; f++) bad.push(...decalsWithoutBias(buildDungeonWorld(f)).map((s) => `f${f}: ${s}`))
    expect(bad).toEqual([])
  })

  it('the town has no NEW z-fighting geometry', () => {
    const found = fights(collect(buildDreamisWorld()))
    expect(found.filter((f) => !KNOWN_TOWN.includes(f))).toEqual([])
    // and the known ones must not multiply
    expect(found.length).toBeLessThanOrEqual(KNOWN_TOWN.length)
  })

  for (let f = 1; f <= 10; f++) {
    it(`dungeon floor ${f} has no z-fighting geometry`, () => {
      expect(fights(collect(buildDungeonWorld(f)))).toEqual([])
    })
  }

  it('the town has no coplanar horizontal (ceiling/floor) fights', () => {
    expect(fightsH(collectFaces(buildDreamisWorld()))).toEqual([])
  })

  for (let f = 1; f <= 10; f++) {
    it(`dungeon floor ${f} has no coplanar horizontal (ceiling/floor) fights`, () => {
      expect(fightsH(collectFaces(buildDungeonWorld(f)))).toEqual([])
    })
  }
})
