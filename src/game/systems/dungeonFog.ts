/**
 * DUNGEON FOG OF WAR — per-floor exploration memory.
 *
 * Each dungeon floor gets a coarse grid of "explored" cells laid over the
 * floor's registered world bounds (the same rect its parchment ART was authored
 * to — see `floorFogBounds`). Walking near a cell marks it explored; both the
 * always-on minimap and the full parchment floor map are then masked so only
 * explored cells show the terrain — the unexplored maze stays dark (and its
 * monsters hidden).
 *
 * This module is PURE logic (no Vue, no DOM) so it is unit-testable. The Vue
 * components read `exploredGrid(floor)` and build their own mask canvas from it.
 *
 * PERSISTENCE: one blob key `dream_dungeon_fog` inside the single epic-state
 * record, holding `{ [floor]: base64bitset }`. Fog therefore survives leaving a
 * floor and coming back, and rides along in cloud saves for free. Writes are
 * throttled (fog only changes as you cross into fresh cells) and flushed on hide
 * so a mid-walk close never drops progress.
 */
import { getState, setState } from '@/use/useEpicState'
import { floorFogBounds, type MapBounds } from '@/game/data/maps'

/** localStorage-blob key (a field inside the one epic-state record). */
export const FOG_KEY = 'dream_dungeon_fog'
/** Cell edge in metres. ~2 m reads as a fine-enough radar without bloating the
 *  bitset (a big floor is ~48×45 cells ≈ 2 kB packed). */
export const FOG_CELL = 2

interface FloorGrid {
  cols: number
  rows: number
  bounds: MapBounds
  cells: Uint8Array // 1 = explored
}

/** A read-only snapshot the renderers consume to build their mask. */
export interface ExploredGrid {
  cols: number
  rows: number
  bounds: MapBounds
  cell: number
  cells: Uint8Array
}

const grids = new Map<number, FloorGrid>()

// A monotonically-rising counter bumped whenever ANY cell flips to explored, so
// UI can cheaply tell "did the fog change since I last drew?" without diffing.
let version = 0
export const fogVersion = (): number => version

const dims = (b: MapBounds): { cols: number; rows: number } => ({
  cols: Math.max(1, Math.ceil((b.x1 - b.x0) / FOG_CELL)),
  rows: Math.max(1, Math.ceil((b.z1 - b.z0) / FOG_CELL))
})

// ── compact bitset <-> base64 (btoa/atob exist in both browser + node 16+) ─────
const packBits = (cells: Uint8Array): string => {
  const bytes = new Uint8Array(Math.ceil(cells.length / 8))
  for (let i = 0; i < cells.length; i++) if (cells[i]) bytes[i >> 3]! |= 1 << (i & 7)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
  return btoa(bin)
}
const unpackBits = (s: string, n: number): Uint8Array => {
  const out = new Uint8Array(n)
  let bin = ''
  try { bin = atob(s) } catch { return out }
  for (let i = 0; i < n; i++) {
    const byte = bin.charCodeAt(i >> 3)
    if (byte && byte & (1 << (i & 7))) out[i] = 1
  }
  return out
}

// ── throttled persistence ─────────────────────────────────────────────────────
const dirty = new Set<number>()
let persistTimer: ReturnType<typeof setTimeout> | null = null
const PERSIST_THROTTLE_MS = 800

/** Write every dirty floor's bitset back into the epic-state blob NOW. Also
 *  wired to page-hide so a close mid-walk can't drop the last few cells. */
export const flushFog = (): void => {
  if (persistTimer != null) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
  if (dirty.size === 0) return
  const store: Record<string, string> = { ...getState<Record<string, string>>(FOG_KEY, {}) }
  for (const f of dirty) {
    const g = grids.get(f)
    if (g) store[String(f)] = packBits(g.cells)
  }
  dirty.clear()
  setState(FOG_KEY, store)
}
const schedulePersist = (floor: number): void => {
  dirty.add(floor)
  if (persistTimer != null) return
  persistTimer = setTimeout(flushFog, PERSIST_THROTTLE_MS)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushFog)
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushFog()
  })
}

// ── grid load (from persisted blob, lazily) ────────────────────────────────────
const load = (floor: number): FloorGrid | null => {
  let g = grids.get(floor)
  if (g) return g
  const b = floorFogBounds(floor)
  if (!b) return null // unknown floor (e.g. a challenge instance) — no fog
  const { cols, rows } = dims(b)
  const n = cols * rows
  const saved = getState<Record<string, string>>(FOG_KEY, {})[String(floor)]
  const cells = saved ? unpackBits(saved, n) : new Uint8Array(n)
  g = { cols, rows, bounds: b, cells }
  grids.set(floor, g)
  return g
}

/**
 * Mark every cell within `radius` metres of world (x,z) as explored. Returns
 * whether anything actually changed (so callers can skip redraw/persist churn
 * while the player stands in already-seen ground).
 */
export const reveal = (floor: number, x: number, z: number, radius = 6): boolean => {
  const g = load(floor)
  if (!g) return false
  const b = g.bounds
  const minCol = Math.max(0, Math.floor((x - radius - b.x0) / FOG_CELL))
  const maxCol = Math.min(g.cols - 1, Math.floor((x + radius - b.x0) / FOG_CELL))
  const minRow = Math.max(0, Math.floor((z - radius - b.z0) / FOG_CELL))
  const maxRow = Math.min(g.rows - 1, Math.floor((z + radius - b.z0) / FOG_CELL))
  const r2 = radius * radius
  let changed = false
  for (let row = minRow; row <= maxRow; row++) {
    const cz = b.z0 + (row + 0.5) * FOG_CELL
    for (let col = minCol; col <= maxCol; col++) {
      const cx = b.x0 + (col + 0.5) * FOG_CELL
      const dx = cx - x
      const dz = cz - z
      if (dx * dx + dz * dz > r2) continue
      const idx = row * g.cols + col
      if (!g.cells[idx]) {
        g.cells[idx] = 1
        changed = true
      }
    }
  }
  if (changed) {
    version++
    schedulePersist(floor)
  }
  return changed
}

/** Is the cell containing world (x,z) explored? */
export const isExplored = (floor: number, x: number, z: number): boolean => {
  const g = load(floor)
  if (!g) return false
  const b = g.bounds
  const col = Math.floor((x - b.x0) / FOG_CELL)
  const row = Math.floor((z - b.z0) / FOG_CELL)
  if (col < 0 || row < 0 || col >= g.cols || row >= g.rows) return false
  return g.cells[row * g.cols + col] === 1
}

/** Read-only grid snapshot for the renderers. Shares the live `cells` buffer —
 *  callers must not mutate it. */
export const exploredGrid = (floor: number): ExploredGrid | null => {
  const g = load(floor)
  if (!g) return null
  return { cols: g.cols, rows: g.rows, bounds: g.bounds, cell: FOG_CELL, cells: g.cells }
}

/** Fraction of the floor explored (0..1) — handy for a "explored 42%" readout. */
export const exploredFraction = (floor: number): number => {
  const g = load(floor)
  if (!g || g.cells.length === 0) return 0
  let n = 0
  for (let i = 0; i < g.cells.length; i++) if (g.cells[i]) n++
  return n / g.cells.length
}

/** Test-only: drop in-memory grids + pending writes (does NOT touch the blob). */
export const __resetFogMemory = (): void => {
  grids.clear()
  dirty.clear()
  if (persistTimer != null) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
}
