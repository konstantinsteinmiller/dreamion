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

// ── material helpers ──
export const flat = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, fog: false })
export const tex = (name: string, rx = 1, ry = 1): THREE.Material => tiledMaterial(name, rx, ry)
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
