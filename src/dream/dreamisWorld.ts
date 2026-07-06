import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { box, billboard, crossSprite, makeRng, buildNightSky, type DreamWorld, type Aabb } from './worldKit'

/**
 * DREAMIS — a fortified harbour town in the spirit of Gothic 2's Khorinis.
 * A stone town wall with two gate towers (each a closable fortress gate)
 * encloses three districts along a main street that climbs from the harbour:
 *
 *   • Trading district  (by the Harbour Gate) — market stalls, a merchant,
 *     and the town Barracks (recruit quarters + prison cells).
 *   • Artisans district (mid-town) — smithy, armoury, alchemist.
 *   • High district     (upper town, by the Upper Gate) — wealthy traders,
 *     the courthouse (judge) and the mayor's manor.
 *
 * The builder returns the world plus a `props` map (openable gates) and the
 * NPC/merchant/interaction spots the scene populates.
 */

export interface NpcSpot {
  id: string
  kind: 'guard' | 'citizen' | 'merchant' | 'artisan' | 'noble' | 'recruit' | 'prisoner'
  x: number
  z: number
  name: string
  /** merchant stock id (systems/merchants), if this NPC trades. */
  merchant?: string
  /** dialogue npcId, if this NPC talks. */
  dialogue?: string
}

export interface BuildingLabel { x: number; z: number; text: string }

export interface DreamisWorld extends DreamWorld {
  props: Map<string, THREE.Object3D>
  npcSpots: NpcSpot[]
  gates: Array<{ id: string; x: number; z: number }>
  labels: BuildingLabel[]
  spawn: { x: number; z: number; yaw: number }
}

// town interior extents (wall runs just outside these)
const X0 = -38
const X1 = 38
const ZS = 26 // south wall (Harbour Gate)
const ZN = -46 // north wall (Upper Gate)
const WALL_H = 5

const flat = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })

export const buildDreamisWorld = (): DreamisWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const props = new Map<string, THREE.Object3D>()
  const npcSpots: NpcSpot[] = []
  const labels: BuildingLabel[] = []
  const rnd = makeRng(4242)

  // sky dome + stars + sun/moon (driven by the clock via setSkyTime)
  buildNightSky(group)

  // ── ground: sea to the south, land for the town, paved main street ──
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 120), tiledMaterial('water', 14, 8))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, -0.05, 70)
  group.add(sea)
  const waterTexture = (sea.material as THREE.MeshBasicMaterial).map

  const land = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), tiledMaterial('floor-dirt', 30, 30))
  land.rotation.x = -Math.PI / 2
  land.position.set(0, 0, ZN - 30)
  group.add(land)
  const townFloor = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 6, ZS - ZN + 6), tiledMaterial('floor-dirt', 22, 22))
  townFloor.rotation.x = -Math.PI / 2
  townFloor.position.set(0, 0.001, (ZS + ZN) / 2)
  group.add(townFloor)
  // main street (paving) up the middle + a cross street per district
  const paveMain = new THREE.Mesh(new THREE.PlaneGeometry(6, ZS - ZN), tiledMaterial('floor-paving', 3, 36))
  paveMain.rotation.x = -Math.PI / 2
  paveMain.position.set(0, 0.01, (ZS + ZN) / 2)
  group.add(paveMain)
  for (const cz of [16, -2, -22]) {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 6, 5), tiledMaterial('floor-paving', 14, 3))
    cross.rotation.x = -Math.PI / 2
    cross.position.set(0, 0.01, cz)
    group.add(cross)
  }

  // ── town wall + battlements ──
  const wallMat = tiledMaterial('wall-stone', 4, 2)
  const merlon = flat(0x6b6b73)
  const wallRun = (x0: number, z0: number, x1: number, z1: number): void => {
    const cx = (x0 + x1) / 2
    const cz = (z0 + z1) / 2
    const len = Math.hypot(x1 - x0, z1 - z0)
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    const sx = horiz ? len : 1.4
    const sz = horiz ? 1.4 : len
    box(group, colliders, cx, WALL_H / 2, cz, sx, WALL_H, sz, wallMat)
    // battlement merlons along the top
    const n = Math.floor(len / 2)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const mx = x0 + (x1 - x0) * t
      const mz = z0 + (z1 - z0) * t
      box(group, null, mx, WALL_H + 0.4, mz, horiz ? 0.9 : 1.6, 0.8, horiz ? 1.6 : 0.9, merlon)
    }
  }
  const GATE_W = 5
  // south wall (harbour) with a central gate gap
  wallRun(X0, ZS, -GATE_W / 2, ZS)
  wallRun(GATE_W / 2, ZS, X1, ZS)
  // north wall (upper) with a central gate gap
  wallRun(X0, ZN, -GATE_W / 2, ZN)
  wallRun(GATE_W / 2, ZN, X1, ZN)
  // east + west walls (solid)
  wallRun(X0, ZS, X0, ZN)
  wallRun(X1, ZS, X1, ZN)

  // ── gate towers + closable fortress gates ──
  const buildGate = (id: string, gz: number, facing: number): void => {
    // two flanking towers
    for (const sx of [-1, 1]) {
      const tx = sx * (GATE_W / 2 + 1.8)
      box(group, colliders, tx, 3.4, gz, 3.4, 6.8, 3.4, wallMat)
      box(group, null, tx, 7, gz, 3.8, 0.6, 3.8, merlon)
      for (let a = 0; a < 4; a++) box(group, null, tx + (a % 2 ? 1.4 : -1.4), 7.6, gz + (a < 2 ? 1.4 : -1.4), 0.8, 0.9, 0.8, merlon)
    }
    // lintel over the gateway
    box(group, null, 0, 6.2, gz, GATE_W + 1.2, 1.4, 1.6, wallMat)
    // the hinged fortress gate (two wooden leaves on a pivot)
    const pivot = new THREE.Group()
    pivot.position.set(0, 0, gz)
    const gateMat = flat(0x5a3e20)
    const bandMat = flat(0x2c2824)
    const leaf = new THREE.Group()
    const plank = box(leaf, null, 0, 2.6, 0, GATE_W + 0.4, 5.2, 0.4, gateMat)
    void plank
    for (const by of [1, 2.6, 4.2]) box(leaf, null, 0, by, 0.05, GATE_W + 0.5, 0.35, 0.45, bandMat)
    for (const bx of [-1.6, 0, 1.6]) box(leaf, null, bx, 2.6, 0.05, 0.35, 5.0, 0.45, bandMat)
    pivot.add(leaf)
    group.add(pivot)
    props.set(`gate-${id}`, pivot)
    // gate collider (removed by the scene while open)
    colliders.push({ x0: -GATE_W / 2 - 0.3, z0: gz - 0.4, x1: GATE_W / 2 + 0.3, z1: gz + 0.4 })
    void facing
  }
  buildGate('harbour', ZS, 1)
  buildGate('upper', ZN, -1)

  // ── a simple building helper ──
  const roofMat = flat(0x6e2f24) // clay tile
  const woodMat = tiledMaterial('wall-planks', 2, 2)
  const stoneMat = tiledMaterial('wall-stone', 2, 2)
  const building = (
    cx: number, cz: number, w: number, d: number, h: number,
    label: string, opts: { stone?: boolean; door?: number } = {}
  ): void => {
    const mat = opts.stone ? stoneMat : woodMat
    box(group, colliders, cx, h / 2, cz, w, h, d, mat)
    // pitched roof (two angled slabs)
    const rh = 1.2
    for (const s of [-1, 1]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.3, d / 2 + 0.4), roofMat)
      slab.position.set(cx, h + rh / 2, cz + s * (d / 4))
      slab.rotation.x = s * 0.5
      group.add(slab)
    }
    box(group, null, cx, h + rh, cz, w + 0.7, 0.3, 0.35, flat(0x50221a)) // ridge
    // door on the side facing the street (opts.door = z offset direction)
    const doorZ = cz + (opts.door ?? 1) * (d / 2 + 0.02)
    billboard(group, billboards, 'door', cx, doorZ, 1.2, 2.2)
    labels.push({ x: cx, z: doorZ, text: label })
  }

  // ══ TRADING DISTRICT (near the Harbour Gate, z ~ 10..24) ══
  // market stalls flanking the street
  for (const [sx, sz] of [[-8, 14], [8, 14], [-8, 20], [8, 20]] as const) {
    box(group, colliders, sx, 0.5, sz, 2.6, 1.0, 1.4, tiledMaterial('crate-a')) // counter
    // canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 2.0), flat(sx < 0 ? 0xb2452f : 0x2f6bb2))
    canopy.position.set(sx, 2.2, sz)
    group.add(canopy)
    for (const px of [-1.3, 1.3]) box(group, null, sx + px, 1.1, sz, 0.14, 2.2, 0.14, woodMat)
  }
  // the Barracks (stone) with an attached prison — trading district, east side
  building(24, 16, 12, 8, 4, 'Barracks', { stone: true, door: -1 })
  building(24, 24, 8, 5, 3.2, 'Prison', { stone: true, door: -1 })
  // prison cell bars (fence-metal) + recruit yard fence
  for (let i = 0; i < 3; i++) box(group, null, 21 + i * 2, 1.5, 21.4, 0.1, 3, 1.4, tiledMaterial('fence-metal'))
  // west side: general merchant's shop
  building(-24, 16, 10, 7, 3.6, 'Trader')

  npcSpots.push(
    { id: 'guard-harbour-1', kind: 'guard', x: -GATE_W / 2 - 1.2, z: ZS - 2.5, name: 'Gate Guard' },
    { id: 'guard-harbour-2', kind: 'guard', x: GATE_W / 2 + 1.2, z: ZS - 2.5, name: 'Gate Guard' },
    { id: 'merchant-trader', kind: 'merchant', x: -12, z: 12, name: 'Bartok', merchant: 'edgar', dialogue: 'town-merchant' },
    { id: 'stall-fishwife', kind: 'citizen', x: -8, z: 16, name: 'Fishwife', dialogue: 'town-citizen' },
    { id: 'recruit-1', kind: 'recruit', x: 20, z: 18, name: 'Recruit' },
    { id: 'recruit-2', kind: 'recruit', x: 22, z: 19, name: 'Recruit' },
    { id: 'prisoner-1', kind: 'prisoner', x: 22, z: 22.5, name: 'Prisoner' },
    { id: 'citizen-t1', kind: 'citizen', x: 6, z: 12, name: 'Dockhand', dialogue: 'town-citizen' }
  )

  // ══ ARTISANS DISTRICT (mid-town, z ~ -8..8) ══
  building(-22, 0, 11, 8, 4, 'Smithy')
  building(22, 0, 11, 8, 4, 'Armoury')
  building(-22, -14, 10, 7, 3.8, 'Alchemist')
  // forge glow + anvil outside the smithy
  const forge = box(group, colliders, -16, 0.6, 2, 1.4, 1.2, 1.4, flat(0x2a2a30))
  void forge
  const forgeGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), flat(0xff7a2a))
  forgeGlow.position.set(-16, 1.0, 2.75)
  group.add(forgeGlow)
  box(group, colliders, -16, 0.5, 3.6, 0.9, 1.0, 0.6, flat(0x3a3d46)) // anvil
  npcSpots.push(
    { id: 'smith', kind: 'artisan', x: -16, z: 4.2, name: 'Smith Gorlan', dialogue: 'town-smith', merchant: 'edgar' },
    { id: 'armorer', kind: 'artisan', x: 17, z: 3, name: 'Armourer', dialogue: 'town-citizen', merchant: 'edgar' },
    { id: 'alchemist', kind: 'artisan', x: -16, z: -10.5, name: 'Alchemist Vera', dialogue: 'town-citizen', merchant: 'edgar' },
    { id: 'citizen-a1', kind: 'citizen', x: 4, z: -4, name: 'Townswoman', dialogue: 'town-citizen' },
    { id: 'citizen-a2', kind: 'citizen', x: -4, z: -6, name: 'Porter' }
  )

  // ══ HIGH DISTRICT (upper town, z ~ -40..-12) ══
  building(-24, -22, 12, 9, 5, 'Courthouse', { stone: true })
  building(0, -38, 16, 11, 6, 'Mayor Manor', { stone: true })
  building(24, -22, 11, 8, 4.6, 'Fine Goods', { stone: true })
  building(-22, -34, 9, 7, 4.2, 'Estate', { stone: true })
  building(22, -34, 9, 7, 4.2, 'Estate', { stone: true })
  // a small fountain in the high plaza
  const basin = box(group, colliders, 0, 0.4, -24, 3.2, 0.8, 3.2, stoneMat)
  void basin
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), tiledMaterial('water', 2, 2))
  waterTop.rotation.x = -Math.PI / 2
  waterTop.position.set(0, 0.82, -24)
  group.add(waterTop)
  npcSpots.push(
    { id: 'guard-upper-1', kind: 'guard', x: -GATE_W / 2 - 1.2, z: ZN + 2.5, name: 'Gate Guard' },
    { id: 'guard-upper-2', kind: 'guard', x: GATE_W / 2 + 1.2, z: ZN + 2.5, name: 'Gate Guard' },
    { id: 'judge', kind: 'noble', x: -24, z: -17, name: 'Judge Halvard', dialogue: 'town-noble' },
    { id: 'mayor', kind: 'noble', x: 0, z: -32, name: 'Mayor Aldric', dialogue: 'town-mayor' },
    { id: 'fine-trader', kind: 'merchant', x: 24, z: -17.5, name: 'Isolde', merchant: 'edgar', dialogue: 'town-merchant' },
    { id: 'noble-1', kind: 'noble', x: 6, z: -20, name: 'Noblewoman', dialogue: 'town-noble' },
    { id: 'guard-patrol', kind: 'guard', x: 0, z: -12, name: 'Town Guard' }
  )

  // ── harbour: docks + ships south of the harbour gate ──
  const dockMat = tiledMaterial('floor-wood', 3, 3)
  const dock = new THREE.Mesh(new THREE.PlaneGeometry(8, 18), dockMat)
  dock.rotation.x = -Math.PI / 2
  dock.position.set(0, 0.05, 38)
  group.add(dock)
  // causeway bridging the dock to the Harbour Gate so the town is enterable
  const causeway = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), tiledMaterial('floor-paving', 3, 4))
  causeway.rotation.x = -Math.PI / 2
  causeway.position.set(0, 0.05, 28)
  group.add(causeway)
  for (const dx of [-10, 10]) {
    const pier = new THREE.Mesh(new THREE.PlaneGeometry(3, 14), dockMat)
    pier.rotation.x = -Math.PI / 2
    pier.position.set(dx, 0.05, 40)
    group.add(pier)
  }
  // a couple of moored ships (hull + mast + sail)
  for (const [sx, sz] of [[-12, 44], [12, 46]] as const) {
    box(group, colliders, sx, 0.7, sz, 4, 1.4, 9, flat(0x5a3a1c)) // hull
    box(group, null, sx, 0.9, sz, 3, 0.9, 8, flat(0x6e4a24)) // deck
    box(group, null, sx, 4, sz, 0.3, 6, 0.3, woodMat) // mast
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), flat(0xe8e0cc))
    sail.position.set(sx, 4, sz)
    group.add(sail)
  }
  // spawn on the main dock, facing the harbour gate (north)
  const spawn = { x: 0, z: 42, yaw: 0 }

  // ── street props: lanterns, barrels, crates, a few trees ──
  const barrel = tiledMaterial('crate-b')
  for (let i = 0; i < 18; i++) {
    const px = X0 + 3 + rnd() * (X1 - X0 - 6)
    const pz = ZN + 3 + rnd() * (ZS - ZN - 6)
    if (Math.abs(px) < 3.5) continue // keep the street clear
    const r = rnd()
    if (r < 0.45) box(group, colliders, px, 0.45, pz, 0.8, 0.9, 0.8, barrel)
    else if (r < 0.7) box(group, colliders, px, 0.35, pz, 1.0, 0.7, 0.7, tiledMaterial('crate-a'))
    else crossSprite(group, 'pine', px, pz, 2.2, 3.2, rnd() * Math.PI)
  }
  // lantern posts along the main street
  for (let z = ZS - 4; z > ZN; z -= 8) {
    for (const sx of [-3.4, 3.4]) {
      box(group, null, sx, 1.4, z, 0.16, 2.8, 0.16, woodMat)
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), flat(0xffd27a))
      lamp.position.set(sx, 2.9, z)
      group.add(lamp)
      billboards.push(lamp)
    }
  }

  // ── surrounding forest + roads out of the town ──
  // dirt roads: north to the mountains, east to farmland, west to the mines
  const roadMat = tiledMaterial('floor-dirt', 4, 20)
  const road = (x: number, z: number, w: number, len: number, horiz: boolean): void => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? len : w, horiz ? w : len), roadMat)
    r.rotation.x = -Math.PI / 2
    r.position.set(x, 0.02, z)
    group.add(r)
  }
  road(0, ZN - 24, 5, 40, false) // north road to the mountains
  road(X1 + 22, -8, 5, 40, true) // east road to the farms
  road(X0 - 22, -8, 5, 40, true) // west road to the mines
  // signposts marking the roads
  const signpost = (x: number, z: number): void => {
    box(group, colliders, x, 1.2, z, 0.16, 2.4, 0.16, woodMat)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.1), roofMat)
    arm.position.set(x + 0.6, 2.1, z)
    group.add(arm)
  }
  signpost(3, ZN - 4)
  signpost(X1 + 3, -6)
  signpost(X0 - 3, -6)
  // farmland patches to the east (tilled rows + a barn)
  for (let i = 0; i < 4; i++) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), tiledMaterial('floor-dirt', 4, 2))
    fp.rotation.x = -Math.PI / 2
    fp.position.set(X1 + 30 + (i % 2) * 10, 0.02, -20 + Math.floor(i / 2) * 8)
    group.add(fp)
  }
  // barn (east farmland)
  box(group, colliders, X1 + 34, 2, -6, 8, 4, 6, woodMat)
  box(group, null, X1 + 34, 4.6, -6, 8.6, 1.2, 6.6, roofMat)
  // mine head to the west (stone frame + a dark adit)
  box(group, colliders, X0 - 34, 2.2, -6, 6, 4.4, 5, stoneMat)
  box(group, null, X0 - 34, 1.4, -3.2, 2.4, 2.8, 0.4, flat(0x14100c)) // mine mouth
  // mountains foothill blocks to the north
  for (let i = 0; i < 6; i++) {
    box(group, colliders, -30 + i * 12, 3 + rnd() * 4, ZN - 40 - rnd() * 10, 8 + rnd() * 6, 8 + rnd() * 6, 8, flat(0x4a4640))
  }

  // forest ring: pines + oaks around the town perimeter (kept off the roads)
  for (let i = 0; i < 140; i++) {
    const ang = (i / 140) * Math.PI * 2
    const rad = 52 + rnd() * 30
    const px = Math.cos(ang) * rad
    const pz = Math.sin(ang) * rad * 0.85 - 10
    // skip near the three roads + the harbour front
    if (Math.abs(px) < 5 && pz < ZN) continue
    if (Math.abs(pz + 8) < 5 && Math.abs(px) > X1) continue
    if (pz > 24) continue // leave the harbour clear
    const oak = rnd() < 0.35
    crossSprite(group, oak ? 'tree-oak' : 'pine', px, pz, oak ? 3 : 2.4, oak ? 4 : 3.6, rnd() * Math.PI)
  }

  return {
    group,
    colliders,
    billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: waterTexture ?? null,
    bounds: { x0: X0 + 0.9, z0: ZN + 0.9, x1: X1 - 0.9, z1: 60 },
    props,
    npcSpots,
    gates: [{ id: 'harbour', x: 0, z: ZS }, { id: 'upper', x: 0, z: ZN }],
    labels,
    spawn
  }
}
