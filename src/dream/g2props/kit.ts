import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from '@/dream/textures'

/**
 * Shared kit for the Gothic-2-inspired prop library. Each prop is a small
 * builder that returns a THREE.Group whose LOCAL ORIGIN sits on the ground
 * (y = 0 is the floor, +y is up, the "front" faces +z). The gauntlet showcase
 * places these groups on pedestals and registers a focus label (name + usage).
 *
 * Reinterpret G2 designs — never ship the original assets. Build recognizable,
 * high-fidelity shapes from boxes/cylinders/planes with real textures (no bare
 * flat-colour blocks for the main body of a prop).
 */

export interface G2Prop {
  /** kebab-case unique id (also the debug render-name). */
  id: string
  /** English display name shown in the focus label (e.g. "Anvil"). */
  name: string
  /** One short line describing what it is / what it's for. */
  usage: string
  /** 'mob' = an interactive station in the real game; 'decor' = scenery. */
  kind: 'mob' | 'decor'
  /** Approx footprint radius (m) — used for grid spacing + focus radius. */
  footprint: number
  /** Build the geometry (origin on the ground, front faces +z). */
  build: () => THREE.Group
}

// ── shared proportion constants (P2 style guide) — real-world sizes so every
//    builder uses the same dimensions instead of re-guessing per prop ──
export const DIM = {
  wallThick: 0.3,
  tableH: 0.78,
  seatH: 0.45,
  benchH: 0.45,
  postThick: 0.12,
  shelfH: 2.1,
  barrelR: 0.3,
  barrelH: 0.9,
  crate: 0.9,
  chestW: 1.0, chestD: 0.66, chestH: 0.7,
  doorW: 1.4, doorH: 2.2
} as const

// ── material helpers ──
export const flat = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, fog: false })
export const tex = (name: string, rx = 1, ry = 1): THREE.Material => tiledMaterial(name, rx, ry)
/** A tiling material whose repeat is DERIVED from the surface's world size, so
 *  all surfaces share one texel density instead of eyeballed rx/ry. One texture
 *  tile spans `tileMeters` metres (smaller = finer). Use for consistent density. */
export const texFor = (name: string, worldW: number, worldH: number, tileMeters = 1): THREE.Material =>
  tiledMaterial(name, Math.max(0.25, worldW / tileMeters), Math.max(0.25, worldH / tileMeters))
/** Double-sided textured material — for thin planes (banners, cloth, hides)
 *  that must be visible from BOTH faces, not see-through from behind. */
export const texD = (name: string, rx = 1, ry = 1): THREE.Material => {
  const m = (tiledMaterial(name, rx, ry) as THREE.MeshBasicMaterial).clone()
  m.side = THREE.DoubleSide
  return m
}
export const cut = (name: string): THREE.Material => cutoutMaterial(name, { doubleSide: true })

// ── geometry helpers (all add to the given parent and return the mesh) ──
export const grp = (): THREE.Group => new THREE.Group()

export const box = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number, m: THREE.Material
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m)
  mesh.position.set(cx, cy, cz)
  g.add(mesh)
  return mesh
}

export const cyl = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  rTop: number, rBot: number, h: number, seg: number, m: THREE.Material
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m)
  mesh.position.set(cx, cy, cz)
  g.add(mesh)
  return mesh
}

export const cone = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  r: number, h: number, seg: number, m: THREE.Material
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m)
  mesh.position.set(cx, cy, cz)
  g.add(mesh)
  return mesh
}

export const sphere = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  r: number, m: THREE.Material, wseg = 10, hseg = 8
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, wseg, hseg), m)
  mesh.position.set(cx, cy, cz)
  g.add(mesh)
  return mesh
}

/** A box with thin darker corner posts down its 4 vertical edges — cheaply
 *  breaks the hard-90° flat-cube silhouette for hero props (P2 edge treatment). */
export const bevelBox = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number, m: THREE.Material, trim?: THREE.Material
): THREE.Mesh => {
  const mesh = box(g, cx, cy, cz, sx, sy, sz, m)
  const t = trim ?? flat(0x1c150d)
  const e = Math.min(0.06, Math.min(sx, sz) * 0.14) // corner-post thickness
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, cx + ex * (sx / 2 - e / 2), cy, cz + ez * (sz / 2 - e / 2), e, sy + 0.006, e, t)
  }
  return mesh
}

/** An upright textured plane (a poster/banner/flag/sail). ry rotates it. */
export const plane = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  w: number, h: number, m: THREE.Material, ry = 0
): THREE.Mesh => {
  const geo = new THREE.PlaneGeometry(w, h)
  const mesh = new THREE.Mesh(geo, m)
  mesh.position.set(cx, cy, cz)
  mesh.rotation.y = ry
  g.add(mesh)
  return mesh
}
