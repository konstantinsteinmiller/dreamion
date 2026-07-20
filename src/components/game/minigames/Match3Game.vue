<script setup lang="ts">
// ─── Match3Game — "Gem Match" ───────────────────────────────────────────────
//
// A standalone Candy-Crush-style match-3 played on an 8×8 board of bright,
// colour-blind-readable candy gems (distinct HUE *and* SHAPE each: red heart,
// blue drop, green clover, yellow star, purple diamond, orange hexagon).
//
// Swap two ADJACENT gems (click one then a neighbour, or drag toward one). If
// the swap forms a line of 3+ of one gem, those clear, the gems above FALL to
// fill the gaps, fresh gems drop in from the top, and any new lines chain as a
// cascade (worth progressively more). A swap that forms no line swaps back.
// The starting board is seeded with NO pre-existing matches, and a board with
// no possible move reshuffles itself — so play is endless. Score only; there
// is a New Game button and no progression tie-in.
//
// Fully self-contained Vue OVERLAY: it owns a fixed fullscreen modal, its own
// scoped keydown listener (Escape → close), its own WebAudio SFX, and its own
// visual style. It touches no engine, scene or global state — a host mounts it
// and listens for the single `close` emit.
//
// Art: the authored `mg3-gem-*` cutouts + the `mg3-tile` board tile from
// public/images/dream (scripts/textures/minigame-match3.mjs). The crisp `.4x`
// LOD is used directly so the large gems stay sharp.

import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { prependBaseUrl } from '@/utils/function'
import { getAudioContext } from '@/use/useAssets'

const { t } = useI18n()
const emit = defineEmits<{ (e: 'close'): void }>()

// ── board constants ──────────────────────────────────────────────────────────
const N = 8 // 8×8 grid
const GEMS = ['heart', 'drop', 'clover', 'star', 'diamond', 'hex'] as const
const gemUrl = (type: number) => prependBaseUrl(`/images/dream/mg3-gem-${GEMS[type]}.4x.png`)
const tileUrl = prependBaseUrl('/images/dream/mg3-tile.4x.png')

// board-relative geometry (percent), leaving a small gutter + gaps
const PAD = 2
const GAP = 1.4
const CELL = (100 - 2 * PAD - (N - 1) * GAP) / N
const coord = (i: number) => PAD + i * (CELL + GAP)
const idx = (r: number, c: number) => r * N + c
const slots = Array.from({ length: N * N }, (_, i) => ({ r: Math.floor(i / N), c: i % N }))

// animation timings (ms)
const SWAP_MS = 150
const POP_MS = 200
const FALL_MS = 200
const MAX_CASCADE = 40 // safety guard so a cascade can never loop forever

// ── tile model ────────────────────────────────────────────────────────────
interface Tile {
  id: number
  type: number
  row: number
  col: number
  removing: boolean
  spawning: boolean
}
let nextId = 1
const tiles = ref<Tile[]>([])
const score = ref(0)
const busy = ref(false) // input lock during swap / cascade animation
const selected = ref<{ r: number; c: number } | null>(null)

const pendingTimers = new Set<ReturnType<typeof setTimeout>>()
const later = (fn: () => void, ms: number) => {
  const id = setTimeout(() => {
    pendingTimers.delete(id)
    fn()
  }, ms)
  pendingTimers.add(id)
}

const randType = () => Math.floor(Math.random() * GEMS.length)

// grid (flat, length N*N) built from the live, non-removing tiles.
const buildGrid = (): (Tile | null)[] => {
  const g: (Tile | null)[] = new Array(N * N).fill(null)
  for (const tile of tiles.value) if (!tile.removing) g[idx(tile.row, tile.col)] = tile
  return g
}

// ── matching ────────────────────────────────────────────────────────────────
// All indices that belong to a horizontal or vertical run of 3+ equal gems.
const findMatches = (g: (Tile | null)[]): Set<number> => {
  const m = new Set<number>()
  const typeAt = (r: number, c: number) => g[idx(r, c)]?.type ?? -1
  for (let r = 0; r < N; r++) {
    let run = 1
    for (let c = 1; c < N; c++) {
      if (typeAt(r, c) !== -1 && typeAt(r, c) === typeAt(r, c - 1)) run++
      else {
        if (run >= 3) for (let k = 0; k < run; k++) m.add(idx(r, c - 1 - k))
        run = 1
      }
    }
    if (run >= 3) for (let k = 0; k < run; k++) m.add(idx(r, N - 1 - k))
  }
  for (let c = 0; c < N; c++) {
    let run = 1
    for (let r = 1; r < N; r++) {
      if (typeAt(r, c) !== -1 && typeAt(r, c) === typeAt(r - 1, c)) run++
      else {
        if (run >= 3) for (let k = 0; k < run; k++) m.add(idx(r - 1 - k, c))
        run = 1
      }
    }
    if (run >= 3) for (let k = 0; k < run; k++) m.add(idx(N - 1 - k, c))
  }
  return m
}

// True if a run of 3+ exists anywhere in a flat type array (for move-checking).
const hasRun = (arr: number[]): boolean => {
  for (let r = 0; r < N; r++) {
    let run = 1
    for (let c = 1; c < N; c++) {
      if (arr[idx(r, c)] !== -1 && arr[idx(r, c)] === arr[idx(r, c - 1)]) { if (++run >= 3) return true }
      else run = 1
    }
  }
  for (let c = 0; c < N; c++) {
    let run = 1
    for (let r = 1; r < N; r++) {
      if (arr[idx(r, c)] !== -1 && arr[idx(r, c)] === arr[idx(r - 1, c)]) { if (++run >= 3) return true }
      else run = 1
    }
  }
  return false
}

// Is there any single adjacent swap that would create a match?
const hasPossibleMove = (): boolean => {
  const arr = buildGrid().map((tl) => tl?.type ?? -1)
  const trySwap = (i: number, j: number) => {
    const a = arr[i]!, b = arr[j]!
    arr[i] = b; arr[j] = a
    const ok = hasRun(arr)
    arr[i] = a; arr[j] = b
    return ok
  }
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      if (c < N - 1 && trySwap(idx(r, c), idx(r, c + 1))) return true
      if (r < N - 1 && trySwap(idx(r, c), idx(r + 1, c))) return true
    }
  return false
}

// ── board setup ──────────────────────────────────────────────────────────────
// Seed a full board that has NO pre-existing match (never place a gem that
// completes a run of three with the two cells to its left or above) AND at
// least one legal move; retry the whole fill until both hold.
const initBoard = () => {
  pendingTimers.forEach(clearTimeout)
  pendingTimers.clear()
  busy.value = false
  selected.value = null
  score.value = 0

  let attempts = 0
  do {
    const tg = new Array<number>(N * N).fill(-1)
    const tAt = (r: number, c: number) => tg[idx(r, c)] ?? -1
    const fresh: Tile[] = []
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        let type = randType()
        let guard = 0
        while (
          guard++ < 30 &&
          ((c >= 2 && tAt(r, c - 1) === type && tAt(r, c - 2) === type) ||
            (r >= 2 && tAt(r - 1, c) === type && tAt(r - 2, c) === type))
        ) type = randType()
        tg[idx(r, c)] = type
        fresh.push(reactive<Tile>({ id: nextId++, type, row: r, col: c, removing: false, spawning: false }))
      }
    tiles.value = fresh
    attempts++
  } while (attempts < 12 && !hasPossibleMove())
}

// Rebuild the gem types in place (keeping tiles/positions) when the board has
// no legal move left — same no-initial-match rule, retried until a move exists.
const reshuffle = () => {
  let attempts = 0
  do {
    const tg = new Array<number>(N * N).fill(-1)
    const tAt = (r: number, c: number) => tg[idx(r, c)] ?? -1
    const g = buildGrid()
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        let type = randType()
        let guard = 0
        while (
          guard++ < 30 &&
          ((c >= 2 && tAt(r, c - 1) === type && tAt(r, c - 2) === type) ||
            (r >= 2 && tAt(r - 1, c) === type && tAt(r - 2, c) === type))
        ) type = randType()
        tg[idx(r, c)] = type
        const tile = g[idx(r, c)]
        if (tile) tile.type = type
      }
    attempts++
  } while (attempts < 12 && !hasPossibleMove())
}

// ── swap + cascade ────────────────────────────────────────────────────────
const doSwap = (a: { r: number; c: number }, b: { r: number; c: number }) => {
  const g = buildGrid()
  const ta = g[idx(a.r, a.c)]
  const tb = g[idx(b.r, b.c)]
  if (ta) { ta.row = b.r; ta.col = b.c }
  if (tb) { tb.row = a.r; tb.col = a.c }
}

const trySwap = (a: { r: number; c: number }, b: { r: number; c: number }) => {
  if (busy.value) return
  if (b.r < 0 || b.r >= N || b.c < 0 || b.c >= N) return
  if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return
  busy.value = true
  selected.value = null
  playSwap()
  doSwap(a, b)
  later(() => {
    if (findMatches(buildGrid()).size > 0) {
      resolveCascades(1)
    } else {
      // no match → undo the swap and unlock
      doSwap(a, b)
      playInvalid()
      later(() => { busy.value = false }, SWAP_MS)
    }
  }, SWAP_MS)
}

const gravity = () => {
  const g = buildGrid()
  for (let c = 0; c < N; c++) {
    let write = N - 1
    for (let r = N - 1; r >= 0; r--) {
      const tile = g[idx(r, c)]
      if (!tile) continue
      if (tile.row !== write) tile.row = write
      write--
    }
  }
}

const refill = () => {
  const g = buildGrid()
  for (let c = 0; c < N; c++)
    for (let r = 0; r < N; r++)
      if (!g[idx(r, c)])
        tiles.value.push(reactive<Tile>({ id: nextId++, type: randType(), row: r, col: c, removing: false, spawning: true }))
}

const finish = () => {
  busy.value = false
  selected.value = null
  if (!hasPossibleMove()) reshuffle()
}

// Clear one wave of matches, drop + refill, then recurse for the next cascade.
const resolveCascades = (depth: number) => {
  if (depth > MAX_CASCADE) { finish(); return }
  const g = buildGrid()
  const matched = findMatches(g)
  if (matched.size === 0) { finish(); return }

  score.value += matched.size * 10 * depth // deeper cascades score more
  playMatch(depth)
  matched.forEach((i) => { const tile = g[i]; if (tile) tile.removing = true })

  later(() => {
    tiles.value = tiles.value.filter((tl) => !tl.removing)
    gravity()
    refill()
    later(() => { tiles.value.forEach((tl) => { tl.spawning = false }) }, FALL_MS)
    later(() => resolveCascades(depth + 1), FALL_MS)
  }, POP_MS)
}

// ── pointer input: click-to-select OR drag-to-swap (mouse + touch) ───────────
const boardEl = ref<HTMLElement | null>(null)
const cellFromEvent = (e: PointerEvent): { r: number; c: number } | null => {
  const el = boardEl.value
  if (!el) return null
  const rect = el.getBoundingClientRect()
  const x = ((e.clientX - rect.left) / rect.width) * 100
  const y = ((e.clientY - rect.top) / rect.height) * 100
  const c = Math.floor((x - PAD) / (CELL + GAP))
  const r = Math.floor((y - PAD) / (CELL + GAP))
  if (r < 0 || r >= N || c < 0 || c >= N) return null
  return { r, c }
}

let down: { r: number; c: number; x: number; y: number } | null = null
const DRAG_MIN = 16 // px before a press counts as a directional drag

const onPointerDown = (e: PointerEvent) => {
  if (busy.value) return
  const cell = cellFromEvent(e)
  if (!cell) return
  down = { ...cell, x: e.clientX, y: e.clientY }
}

const onPointerUp = (e: PointerEvent) => {
  const start = down
  down = null
  if (!start || busy.value) return
  const dx = e.clientX - start.x
  const dy = e.clientY - start.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) > DRAG_MIN) {
    // drag → swap with the neighbour in the dominant direction
    const target = Math.abs(dx) > Math.abs(dy)
      ? { r: start.r, c: start.c + (dx > 0 ? 1 : -1) }
      : { r: start.r + (dy > 0 ? 1 : -1), c: start.c }
    trySwap(start, target)
  } else {
    // tap → select / swap-selected
    handleSelect(start)
  }
}

const handleSelect = (cell: { r: number; c: number }) => {
  const sel = selected.value
  if (!sel) { selected.value = cell; return }
  if (sel.r === cell.r && sel.c === cell.c) { selected.value = null; return }
  if (Math.abs(sel.r - cell.r) + Math.abs(sel.c - cell.c) === 1) trySwap(sel, cell)
  else selected.value = cell
}

const isSelected = (tile: Tile) => !!selected.value && selected.value.r === tile.row && selected.value.c === tile.col

// ── WebAudio SFX (self-contained, null-guarded) ─────────────────────────────
const beep = (freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number) => {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    const now = ctx.currentTime
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(gain, now + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(g).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  } catch {
    /* audio unavailable — silent */
  }
}
const playSwap = () => beep(320, 0.08, 'square', 0.04, 380) // soft tick
const playInvalid = () => beep(240, 0.16, 'sawtooth', 0.05, 150) // low "nope" buzz
const playMatch = (depth: number) => {
  // match pop rises in pitch with cascade depth, capped for comfort
  const base = 440 * Math.pow(1.14, Math.min(depth, 9) - 1)
  beep(base, 0.16, 'triangle', 0.08, base * 1.5)
  later(() => beep(base * 2.4, 0.1, 'sine', 0.05, base * 3.4), 60) // sparkle
}

// ── keyboard (scoped) ────────────────────────────────────────────────────────
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown, true)
  initBoard()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown, true)
  pendingTimers.forEach(clearTimeout)
  pendingTimers.clear()
})

const tileStyle = (tile: Tile) => ({
  left: `${coord(tile.col)}%`,
  top: `${coord(tile.row)}%`,
  width: `${CELL}%`,
  height: `${CELL}%`,
  zIndex: String(tile.removing ? 1 : isSelected(tile) ? 4 : 2)
})
const slotStyle = (cell: { r: number; c: number }) => ({
  left: `${coord(cell.c)}%`,
  top: `${coord(cell.r)}%`,
  width: `${CELL}%`,
  height: `${CELL}%`
})
</script>

<template>
  <div class="m3-overlay">
    <div class="m3-backdrop" @click="emit('close')" />

    <div class="m3-panel" role="dialog" aria-modal="true">
      <button class="m3-close" :aria-label="t('dream.minigames.common.close')" @click="emit('close')">✕</button>

      <header class="m3-head">
        <h2 class="m3-title">{{ t('dream.minigames.match3.title') }}</h2>
        <div class="m3-score">
          <span class="m3-score-label">{{ t('dream.minigames.common.score') }}</span>
          <span class="m3-score-val">{{ score }}</span>
        </div>
      </header>

      <p class="m3-howto">{{ t('dream.minigames.match3.howto') }}</p>

      <div
        ref="boardEl"
        class="m3-board"
        @pointerdown="onPointerDown"
        @pointerup="onPointerUp"
      >
        <div
          v-for="(cell, i) in slots"
          :key="'slot-' + i"
          class="m3-slot"
          :style="{ ...slotStyle(cell), backgroundImage: `url('${tileUrl}')` }"
        />

        <div
          v-for="tile in tiles"
          :key="tile.id"
          class="m3-tile"
          :class="{ 'is-removing': tile.removing, 'is-spawning': tile.spawning, 'is-selected': isSelected(tile) }"
          :style="tileStyle(tile)"
        >
          <img class="m3-gem" :src="gemUrl(tile.type)" alt="" draggable="false" />
        </div>
      </div>

      <footer class="m3-foot">
        <button class="m3-btn" @click="initBoard">{{ t('dream.minigames.common.newGame') }}</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.m3-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-family: 'Trebuchet MS', system-ui, sans-serif;
  user-select: none;
  -webkit-user-select: none;
}
.m3-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 30%, rgba(70, 40, 110, 0.72), rgba(10, 6, 20, 0.92));
  backdrop-filter: blur(3px);
}
.m3-panel {
  position: relative;
  width: min(94vw, 520px);
  max-height: 96vh;
  overflow: auto;
  padding: 18px 18px 16px;
  border-radius: 20px;
  color: #fff4fb;
  background: linear-gradient(180deg, #3a1e5c 0%, #221037 100%);
  border: 2px solid #7a4fb0;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}
.m3-close {
  position: absolute;
  top: 10px;
  right: 12px;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #9a6fd0;
  background: rgba(255, 255, 255, 0.08);
  color: #f3e6ff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
}
.m3-close:hover { background: rgba(255, 255, 255, 0.2); }
.m3-close:active { transform: translateY(1px); }
.m3-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-right: 40px;
}
.m3-title {
  margin: 0;
  font-size: clamp(18px, 5vw, 26px);
  font-weight: 800;
  letter-spacing: 0.5px;
  color: #ffe6a0;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}
.m3-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 78px;
  padding: 4px 12px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid #7a4fb0;
}
.m3-score-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: #d9baf0;
}
.m3-score-val {
  font-size: 22px;
  font-weight: 800;
  line-height: 1.1;
  color: #fff;
}
.m3-howto {
  margin: 10px 0 12px;
  font-size: 12.5px;
  line-height: 1.35;
  color: #ddc8f0;
  text-align: center;
}
.m3-board {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 16px;
  background: linear-gradient(160deg, #2c1a4a, #1a0f2e);
  border: 2px solid #5a3f8c;
  box-shadow: inset 0 2px 16px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  touch-action: none;
}
.m3-slot {
  position: absolute;
  border-radius: 10px;
  background-size: cover;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.4);
}
.m3-tile {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: left 0.15s ease, top 0.2s cubic-bezier(0.34, 1.3, 0.7, 1);
  cursor: pointer;
}
.m3-gem {
  width: 96%;
  height: 96%;
  object-fit: contain;
  image-rendering: pixelated;
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.5));
  pointer-events: none;
  transition: transform 0.1s ease;
}
.m3-tile.is-selected {
  filter: drop-shadow(0 0 6px rgba(255, 240, 160, 0.95));
}
.m3-tile.is-selected .m3-gem {
  transform: scale(1.12);
  animation: m3-wiggle 0.5s ease-in-out infinite;
}
.m3-tile:not(.is-selected):hover .m3-gem {
  transform: scale(1.06);
}
.m3-tile.is-spawning .m3-gem {
  animation: m3-drop 0.2s ease-out;
}
.m3-tile.is-removing {
  pointer-events: none;
}
.m3-tile.is-removing .m3-gem {
  animation: m3-pop 0.2s ease-out forwards;
}
@keyframes m3-drop {
  0% { transform: translateY(-140%) scale(0.9); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes m3-pop {
  0% { transform: scale(1); opacity: 1; }
  40% { transform: scale(1.3); opacity: 1; }
  100% { transform: scale(0.1); opacity: 0; }
}
@keyframes m3-wiggle {
  0%, 100% { transform: scale(1.12) rotate(-4deg); }
  50% { transform: scale(1.12) rotate(4deg); }
}
.m3-foot {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}
.m3-btn {
  padding: 10px 24px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  color: #3a1a10;
  background: linear-gradient(180deg, #ffd76a, #f0952a);
  box-shadow: 0 4px 0 #b56a1a, 0 6px 14px rgba(0, 0, 0, 0.4);
  transition: transform 0.08s, box-shadow 0.08s;
}
.m3-btn:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #b56a1a, 0 3px 8px rgba(0, 0, 0, 0.4);
}
</style>
