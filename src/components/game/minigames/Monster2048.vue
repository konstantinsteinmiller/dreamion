<script setup lang="ts">
// ─── Monster2048 — "Monster Merge" ──────────────────────────────────────────
//
// A standalone 2048 clone played with Dreamion monster sprites instead of
// numbers. Equal monsters merge into the NEXT-STRONGER one up a 7-tier ladder
// (weakest → strongest). Slide the whole board with the arrow keys OR by
// swiping/dragging; every board-changing move spawns a fresh low-tier tile.
// Merges add to the score; a full board with no legal move ends the game.
//
// This is a fully self-contained Vue OVERLAY: it owns a fixed fullscreen modal,
// its own keydown listener (scoped + preventDefault on arrows so nothing leaks
// to the game world behind it), its own WebAudio SFX, and its own visual style.
// It does NOT touch the engine, any scene, or global state — a host imports it
// and listens for the single `close` emit.
//
// Art: reuses EXISTING front-facing monster sprites from public/images/dream.
// The board backing is the authored `minigame-2048-board` tile.

import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { prependBaseUrl } from '@/utils/function'
import { getAudioContext } from '@/use/useAssets'

const { t } = useI18n()
const emit = defineEmits<{ (e: 'close'): void }>()

// ── monster merge ladder (weakest → strongest) ──────────────────────────────
// Each entry is an EXISTING `monster-<id>.png` front sprite.
const TIERS = ['molerat', 'swamprat', 'gnome', 'goblin', 'icewolf', 'orc', 'shadowbear'] as const
const MAX_TIER = TIERS.length - 1
// Per-tier frame accent (weak greens → arcane golds), purely cosmetic.
const TIER_COLORS = [
  '#4a7c59', '#3f8a8a', '#3f6bb5', '#7a52c2', '#b24bb2', '#d0892a', '#d6b43a'
]
const spriteUrl = (tier: number) => prependBaseUrl(`/images/dream/monster-${TIERS[tier]}.png`)
// Merge score for landing on a tier (grows up the ladder).
const tierScore = (tier: number) => (tier + 1) * 4

const SIZE = 4 // 4×4 grid
const boardBg = `url("${prependBaseUrl('/images/dream/minigame-2048-board.png')}")`

// ── responsive board geometry (all in board-relative %) ──────────────────────
const PAD = 3
const GAP = 3
const CELL = (100 - 2 * PAD - (SIZE - 1) * GAP) / SIZE // 21.25%
const coord = (i: number) => PAD + i * (CELL + GAP)
const cells = Array.from({ length: SIZE * SIZE }, (_, i) => ({ r: Math.floor(i / SIZE), c: i % SIZE }))

// ── tile model ────────────────────────────────────────────────────────────
interface Tile {
  id: number
  r: number
  c: number
  tier: number
  isNew: boolean
  merged: boolean // popped this move (target of a merge)
  removing: boolean // was absorbed — slides in, then deleted
}
let nextId = 1
const tiles = ref<Tile[]>([])
const score = ref(0)
const best = ref(0)
const gameOver = ref(false)
const busy = ref(false) // input lock during the slide animation

const pendingTimers = new Set<ReturnType<typeof setTimeout>>()
const later = (fn: () => void, ms: number) => {
  const id = setTimeout(() => {
    pendingTimers.delete(id)
    fn()
  }, ms)
  pendingTimers.add(id)
}

// grid[r][c] → Tile | null, built from the live (non-removing) tiles.
const buildGrid = (): (Tile | null)[][] => {
  const g: (Tile | null)[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
  for (const t2 of tiles.value) if (!t2.removing) g[t2.r]![t2.c] = t2
  return g
}

const randomEmptyCell = (g: (Tile | null)[][]): { r: number; c: number } | null => {
  const empty: { r: number; c: number }[] = []
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!g[r]![c]) empty.push({ r, c })
  return empty.length ? empty[Math.floor(Math.random() * empty.length)]! : null
}

const spawnTile = (g: (Tile | null)[][]) => {
  const cell = randomEmptyCell(g)
  if (!cell) return
  const tier = Math.random() < 0.9 ? 0 : 1 // 90% weakest, 10% next
  const tile: Tile = { id: nextId++, r: cell.r, c: cell.c, tier, isNew: true, merged: false, removing: false }
  g[cell.r]![cell.c] = tile
  tiles.value.push(tile)
}

const reset = () => {
  pendingTimers.forEach(clearTimeout)
  pendingTimers.clear()
  tiles.value = []
  score.value = 0
  gameOver.value = false
  busy.value = false
  const g = buildGrid()
  spawnTile(g)
  spawnTile(g)
}

// ── movement ────────────────────────────────────────────────────────────────
// For a direction we walk each line from the FAR edge inward so the first tile
// to move lands against the wall and later tiles stack behind / merge into it.
type Dir = 'up' | 'down' | 'left' | 'right'

const move = (dir: Dir): void => {
  if (busy.value || gameOver.value) return
  const g = buildGrid()
  let moved = false
  let gained = 0

  // Reset per-move flags.
  for (const t2 of tiles.value) {
    t2.isNew = false
    t2.merged = false
  }

  const horizontal = dir === 'left' || dir === 'right'
  const forward = dir === 'right' || dir === 'down' // moving toward higher index

  // Process each line (row for horizontal moves, column for vertical).
  for (let line = 0; line < SIZE; line++) {
    // Gather the tiles on this line in travel order (the far edge first).
    const order: Tile[] = []
    for (let i = 0; i < SIZE; i++) {
      const idx = forward ? SIZE - 1 - i : i
      const tile = horizontal ? g[line]![idx]! : g[idx]![line]!
      if (tile) order.push(tile)
    }
    // Target slot, starting at the far wall and stepping inward.
    let target = forward ? SIZE - 1 : 0
    const step = forward ? -1 : 1
    let lastLanded: Tile | null = null

    for (const tile of order) {
      const prevR = tile.r
      const prevC = tile.c
      // Can we merge into the tile that just landed?
      if (lastLanded && lastLanded.tier === tile.tier && !lastLanded.merged) {
        // Absorb into lastLanded (which sits at target - step).
        const tr = horizontal ? line : target - step
        const tcc = horizontal ? target - step : line
        tile.r = tr
        tile.c = tcc
        tile.removing = true
        lastLanded.merged = true
        if (lastLanded.tier < MAX_TIER) lastLanded.tier += 1
        gained += tierScore(lastLanded.tier)
        moved = true
        lastLanded = null // a merged tile cannot merge again this move
        continue
      }
      // Otherwise slide to the current target slot.
      const nr = horizontal ? line : target
      const nc = horizontal ? target : line
      if (nr !== prevR || nc !== prevC) moved = true
      tile.r = nr
      tile.c = nc
      lastLanded = tile
      target += step
    }
  }

  if (!moved) return

  busy.value = true
  score.value += gained
  if (score.value > best.value) best.value = score.value
  playSlide()
  if (gained > 0) later(playPop, 90)

  // After the slide transition, drop absorbed tiles, spawn, and re-check.
  later(() => {
    tiles.value = tiles.value.filter((t2) => !t2.removing)
    const g2 = buildGrid()
    spawnTile(g2)
    busy.value = false
    if (!hasMoves(buildGrid())) {
      gameOver.value = true
      playGameOver()
    }
  }, 130)
}

const hasMoves = (g: (Tile | null)[][]): boolean => {
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      const cur = g[r]![c]
      if (!cur) return true
      const right = g[r]![c + 1]
      if (c + 1 < SIZE && right && right.tier === cur.tier) return true
      const down = g[r + 1]?.[c]
      if (r + 1 < SIZE && down && down.tier === cur.tier) return true
    }
  return false
}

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
const playSlide = () => beep(420, 0.12, 'sawtooth', 0.05, 210) // whoosh
const playPop = () => beep(660, 0.14, 'triangle', 0.09, 990) // merge pop
const playGameOver = () => {
  beep(300, 0.5, 'sine', 0.1, 90)
  later(() => beep(220, 0.6, 'sine', 0.08, 70), 120)
}

// ── keyboard (scoped to the overlay) ─────────────────────────────────────────
const KEY_DIR: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
  W: 'up',
  S: 'down',
  A: 'left',
  D: 'right'
}
const onKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
    return
  }
  const dir = KEY_DIR[e.key]
  if (dir) {
    // Stop arrows/WASD from leaking to the game world behind the modal.
    e.preventDefault()
    e.stopPropagation()
    move(dir)
  }
}

// ── touch / pointer swipe ────────────────────────────────────────────────────
const swipe = reactive({ active: false, x: 0, y: 0 })
const SWIPE_MIN = 24
const onPointerDown = (e: PointerEvent) => {
  swipe.active = true
  swipe.x = e.clientX
  swipe.y = e.clientY
}
const onPointerUp = (e: PointerEvent) => {
  if (!swipe.active) return
  swipe.active = false
  const dx = e.clientX - swipe.x
  const dy = e.clientY - swipe.y
  const adx = Math.abs(dx)
  const ady = Math.abs(dy)
  if (Math.max(adx, ady) < SWIPE_MIN) return
  if (adx > ady) move(dx > 0 ? 'right' : 'left')
  else move(dy > 0 ? 'down' : 'up')
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown, true)
  reset()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown, true)
  pendingTimers.forEach(clearTimeout)
  pendingTimers.clear()
})

const tileStyle = (tile: Tile) => ({
  left: `${coord(tile.c)}%`,
  top: `${coord(tile.r)}%`,
  width: `${CELL}%`,
  height: `${CELL}%`,
  '--accent': TIER_COLORS[tile.tier],
  zIndex: String(tile.removing ? 1 : tile.merged ? 3 : 2)
})
const slotStyle = (cell: { r: number; c: number }) => ({
  left: `${coord(cell.c)}%`,
  top: `${coord(cell.r)}%`,
  width: `${CELL}%`,
  height: `${CELL}%`
})
</script>

<template>
  <div class="mm-overlay" @pointerdown="onPointerDown" @pointerup="onPointerUp">
    <div class="mm-backdrop" @click="emit('close')" />

    <div class="mm-panel" role="dialog" aria-modal="true">
      <button class="mm-close" :aria-label="t('dream.minigames.common.close')" @click="emit('close')">✕</button>

      <header class="mm-head">
        <h2 class="mm-title">{{ t('dream.minigames.monster2048.title') }}</h2>
        <div class="mm-scores">
          <div class="mm-score">
            <span class="mm-score-label">{{ t('dream.minigames.common.score') }}</span>
            <span class="mm-score-val">{{ score }}</span>
          </div>
        </div>
      </header>

      <p class="mm-howto">{{ t('dream.minigames.monster2048.howto') }}</p>

      <div class="mm-board" :style="{ backgroundImage: boardBg }">
        <div v-for="(cell, i) in cells" :key="'slot-' + i" class="mm-slot" :style="slotStyle(cell)" />

        <div
          v-for="tile in tiles"
          :key="tile.id"
          class="mm-tile"
          :class="{ 'is-new': tile.isNew, 'is-merged': tile.merged }"
          :style="tileStyle(tile)"
        >
          <div class="mm-tile-inner">
            <img class="mm-tile-img" :src="spriteUrl(tile.tier)" :alt="TIERS[tile.tier]" draggable="false" />
          </div>
        </div>

        <div v-if="gameOver" class="mm-over">
          <div class="mm-over-text">{{ t('dream.minigames.common.gameOver') }}</div>
          <button class="mm-btn" @click="reset">{{ t('dream.minigames.common.newGame') }}</button>
        </div>
      </div>

      <footer class="mm-foot">
        <button class="mm-btn mm-btn-ghost" @click="reset">{{ t('dream.minigames.common.newGame') }}</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.mm-overlay {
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
  touch-action: none;
}
.mm-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 35%, rgba(40, 30, 70, 0.72), rgba(6, 5, 12, 0.9));
  backdrop-filter: blur(3px);
}
.mm-panel {
  position: relative;
  width: min(94vw, 460px);
  max-height: 96vh;
  overflow: auto;
  padding: 18px 18px 16px;
  border-radius: 18px;
  color: #f4f0ff;
  background: linear-gradient(180deg, #2b2450 0%, #171233 100%);
  border: 2px solid #4a3f7a;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.mm-close {
  position: absolute;
  top: 10px;
  right: 12px;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid #5a4f8f;
  background: rgba(255, 255, 255, 0.06);
  color: #e9e3ff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s, transform 0.1s;
}
.mm-close:hover {
  background: rgba(255, 255, 255, 0.16);
}
.mm-close:active {
  transform: translateY(1px);
}
.mm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-right: 40px;
}
.mm-title {
  margin: 0;
  font-size: clamp(18px, 5vw, 24px);
  font-weight: 800;
  letter-spacing: 0.5px;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
}
.mm-scores {
  display: flex;
  gap: 8px;
}
.mm-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 74px;
  padding: 4px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid #47407a;
}
.mm-score-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: #b9b0e6;
}
.mm-score-val {
  font-size: 20px;
  font-weight: 800;
  line-height: 1.1;
}
.mm-howto {
  margin: 10px 0 12px;
  font-size: 12.5px;
  line-height: 1.35;
  color: #c8c1ee;
  text-align: center;
}
.mm-board {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 14px;
  background-color: #221c40;
  background-size: 33%;
  image-rendering: pixelated;
  border: 2px solid #3d3568;
  box-shadow: inset 0 2px 14px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}
.mm-slot {
  position: absolute;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.28);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.4);
}
.mm-tile {
  position: absolute;
  transition: left 0.12s ease, top 0.12s ease;
}
.mm-tile-inner {
  width: 100%;
  height: 100%;
  border-radius: 10px;
  background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 78%, #fff 6%), color-mix(in srgb, var(--accent) 55%, #000 30%));
  border: 2px solid color-mix(in srgb, var(--accent) 60%, #fff 30%);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.mm-tile-img {
  width: 84%;
  height: 84%;
  object-fit: contain;
  image-rendering: pixelated;
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.45));
  pointer-events: none;
}
.mm-tile.is-new .mm-tile-inner {
  animation: mm-appear 0.16s ease-out;
}
.mm-tile.is-merged .mm-tile-inner {
  animation: mm-pop 0.16s ease-out;
}
@keyframes mm-appear {
  0% {
    transform: scale(0.1);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
@keyframes mm-pop {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}
.mm-over {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: rgba(12, 8, 26, 0.78);
  backdrop-filter: blur(2px);
  animation: mm-fade 0.25s ease-out;
}
@keyframes mm-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.mm-over-text {
  font-size: clamp(22px, 7vw, 32px);
  font-weight: 900;
  color: #ffd76a;
  text-shadow: 0 3px 10px rgba(0, 0, 0, 0.6);
  letter-spacing: 1px;
}
.mm-foot {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}
.mm-btn {
  padding: 10px 22px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  color: #241a10;
  background: linear-gradient(180deg, #ffd76a, #e8a52a);
  box-shadow: 0 4px 0 #a5701a, 0 6px 14px rgba(0, 0, 0, 0.4);
  transition: transform 0.08s, box-shadow 0.08s;
}
.mm-btn:active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 #a5701a, 0 3px 8px rgba(0, 0, 0, 0.4);
}
.mm-btn-ghost {
  color: #efe9ff;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid #5a4f8f;
  box-shadow: none;
}
.mm-btn-ghost:active {
  transform: translateY(1px);
  box-shadow: none;
}
</style>
