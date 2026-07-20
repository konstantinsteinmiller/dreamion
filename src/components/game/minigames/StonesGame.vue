<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAudioContext } from '@/use/useAssets'
import { prependBaseUrl } from '@/utils/function'

/**
 * RUNESTONE PUZZLE — a self-contained "lights-out" minigame on a 3×3 board of
 * carved runestones (Zanzarah-style lockpick). Clicking a stone TOGGLES it and
 * its four orthogonal neighbours between lit and unlit; the goal is to make
 * every stone go dark. The scramble applies 3–5 random valid clicks to an
 * all-off board, so the start state is ALWAYS solvable in a few moves.
 *
 * Fully engine-independent: pure Vue state, textures loaded by URL, and short
 * synth tones via the shared AudioContext (guarded for a null context). The
 * host mounts this as a fullscreen overlay and listens for `close`.
 */
const emit = defineEmits<{ (e: 'close'): void }>()

const { t } = useI18n()

// texture URLs (low-LOD base PNGs; rendered pixel-crisp — no engine detail dep)
const litUrl = `url("${prependBaseUrl('/images/dream/stone-rune-lit.png')}")`
const dimUrl = `url("${prependBaseUrl('/images/dream/stone-rune-dim.png')}")`
const boardUrl = `url("${prependBaseUrl('/images/dream/stone-board-frame.png')}")`

// ── board state ──────────────────────────────────────────────────────────────
const board = ref<boolean[]>(Array(9).fill(false)) // true = lit
const moves = ref(0)
const won = ref(false)
const flashing = ref(false) // brief win-flash before the "you won" panel
let winTimer: ReturnType<typeof setTimeout> | null = null

const litCount = computed(() => board.value.filter(Boolean).length)

/** Flip cell `i` and its orthogonal neighbours on board array `b`. */
const applyToggle = (b: boolean[], i: number): void => {
  const r = Math.floor(i / 3)
  const c = i % 3
  const flip = (rr: number, cc: number): void => {
    if (rr < 0 || rr > 2 || cc < 0 || cc > 2) return
    b[rr * 3 + cc] = !b[rr * 3 + cc]
  }
  flip(r, c)
  flip(r - 1, c)
  flip(r + 1, c)
  flip(r, c - 1)
  flip(r, c + 1)
}

/** Build a SOLVABLE easy scramble: apply 3–5 distinct valid clicks to an
 *  all-off board. Any state reachable that way is solvable by replaying the
 *  same clicks. Retry if the scramble happens to cancel back to all-off. */
const makeScramble = (): boolean[] => {
  const b = Array(9).fill(false)
  const clicks = 3 + Math.floor(Math.random() * 3) // 3..5
  const used = new Set<number>()
  while (used.size < clicks) {
    const i = Math.floor(Math.random() * 9)
    if (used.has(i)) continue
    used.add(i)
    applyToggle(b, i)
  }
  return b.every((v) => !v) ? makeScramble() : b
}

const newGame = (): void => {
  if (winTimer) { clearTimeout(winTimer); winTimer = null }
  board.value = makeScramble()
  moves.value = 0
  won.value = false
  flashing.value = false
}

const onCell = (i: number): void => {
  if (won.value || flashing.value) return
  const before = litCount.value
  const next = board.value.slice()
  applyToggle(next, i)
  board.value = next
  moves.value++
  blip(litCount.value < before ? 392 : 232, 0.09, 'square', 0.05) // clear vs place
  if (litCount.value === 0) {
    flashing.value = true
    winArpeggio()
    winTimer = setTimeout(() => { won.value = true; flashing.value = false }, 620)
  }
}

// ── synth SFX (short tones; no audio files) ──────────────────────────────────
const blip = (freq: number, dur: number, type: OscillatorType = 'square', vol = 0.05, when = 0): void => {
  const ctx = getAudioContext()
  if (!ctx) return
  const t0 = ctx.currentTime + when
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.03)
}

/** A rising four-note arpeggio on solve. */
const winArpeggio = (): void => {
  const notes = [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6
  notes.forEach((f, k) => blip(f, 0.32, 'triangle', 0.06, k * 0.1))
}

// ── keyboard: Escape closes ───────────────────────────────────────────────────
const onKey = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') { e.preventDefault(); emit('close') }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  newGame()
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  if (winTimer) clearTimeout(winTimer)
})
</script>

<template>
  <div class="stones-overlay" @click.self="emit('close')">
    <div class="stones-panel" :class="{ flashing }">
      <button class="stones-close" :aria-label="t('dream.minigames.common.close')" @click="emit('close')">✕</button>

      <h2 class="stones-title">{{ t('dream.minigames.stones.title') }}</h2>
      <p class="stones-howto">{{ t('dream.minigames.stones.howto') }}</p>

      <div class="stones-board" :style="{ backgroundImage: boardUrl }">
        <button
          v-for="(lit, i) in board"
          :key="i"
          class="stones-cell"
          :class="{ lit }"
          :style="{ backgroundImage: lit ? litUrl : dimUrl }"
          type="button"
          @click="onCell(i)"
        />
        <transition name="stones-win-fade">
          <div v-if="won" class="stones-win">
            <div class="stones-win-text">{{ t('dream.minigames.common.youWin') }}</div>
            <button class="stones-btn" type="button" @click="newGame">
              {{ t('dream.minigames.common.newGame') }}
            </button>
          </div>
        </transition>
      </div>

      <div class="stones-footer">
        <div class="stones-moves">
          <span class="stones-moves-label">{{ t('dream.minigames.common.moves') }}</span>
          <span class="stones-moves-count">{{ moves }}</span>
        </div>
        <button class="stones-btn ghost" type="button" @click="newGame">
          {{ t('dream.minigames.common.newGame') }}
        </button>
        <button class="stones-btn ghost" type="button" @click="emit('close')">
          {{ t('dream.minigames.common.close') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stones-overlay {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(ellipse at center, rgba(8, 6, 14, 0.72), rgba(2, 1, 4, 0.92));
  pointer-events: auto;
  font-family: 'Cinzel', Georgia, serif;
}
.stones-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  padding: clamp(1rem, 3vmin, 1.8rem) clamp(1.2rem, 3.4vmin, 2.2rem) clamp(1rem, 2.6vmin, 1.6rem);
  max-width: 94vw;
  border-radius: 12px;
  background: linear-gradient(160deg, #2a2733 0%, #1c1a24 60%, #141119 100%);
  box-shadow:
    0 1.6rem 3rem rgba(0, 0, 0, 0.72),
    inset 0 0 0 2px rgba(120, 108, 150, 0.35),
    inset 0 0 0 4px rgba(20, 16, 28, 0.7);
  transition: box-shadow 0.2s ease;
}
.stones-panel.flashing {
  box-shadow:
    0 0 3rem rgba(64, 220, 210, 0.7),
    0 1.6rem 3rem rgba(0, 0, 0, 0.72),
    inset 0 0 0 2px rgba(90, 240, 224, 0.8),
    inset 0 0 2rem rgba(64, 220, 210, 0.5);
}
.stones-title {
  margin: 0;
  font-size: clamp(1.1rem, 3.2vmin, 1.7rem);
  letter-spacing: 0.06em;
  color: #e9ddff;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
}
.stones-howto {
  margin: 0;
  max-width: 34ch;
  text-align: center;
  font-family: Georgia, serif;
  font-size: clamp(0.72rem, 1.9vmin, 0.92rem);
  line-height: 1.4;
  color: rgba(210, 200, 230, 0.8);
}
.stones-board {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(0.35rem, 1.4vmin, 0.7rem);
  padding: clamp(0.5rem, 1.8vmin, 0.9rem);
  border-radius: 10px;
  background-size: 128px 128px;
  background-color: #201e26;
  image-rendering: pixelated;
  box-shadow: inset 0 0 0 3px rgba(10, 8, 14, 0.8), inset 0 0 1.4rem rgba(0, 0, 0, 0.7);
}
.stones-cell {
  width: clamp(58px, 15vmin, 92px);
  height: clamp(58px, 15vmin, 92px);
  padding: 0;
  border: none;
  border-radius: 10px;
  background-color: transparent;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  cursor: pointer;
  transition: transform 0.1s ease, filter 0.14s ease;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
}
.stones-cell.lit {
  filter: drop-shadow(0 0 8px rgba(47, 216, 200, 0.85)) drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
}
.stones-cell:hover { transform: translateY(-2px) scale(1.03); }
.stones-cell:active { transform: scale(0.94); }
.stones-panel.flashing .stones-cell { animation: stones-clear 0.6s ease; }
@keyframes stones-clear {
  0% { filter: drop-shadow(0 0 18px rgba(120, 255, 244, 1)) brightness(2.4); }
  100% { filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6)) brightness(1); }
}
.stones-win {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  border-radius: 10px;
  background: radial-gradient(ellipse at center, rgba(20, 40, 44, 0.86), rgba(6, 12, 16, 0.94));
  backdrop-filter: blur(2px);
}
.stones-win-text {
  font-size: clamp(1.4rem, 4.4vmin, 2.4rem);
  letter-spacing: 0.08em;
  color: #9ffff2;
  text-shadow: 0 0 14px rgba(64, 220, 210, 0.9), 0 2px 6px #000;
}
.stones-footer {
  display: flex;
  align-items: center;
  gap: clamp(0.6rem, 2vmin, 1.2rem);
  margin-top: 0.2rem;
}
.stones-moves {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
}
.stones-moves-label {
  font-family: Georgia, serif;
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(200, 190, 220, 0.65);
}
.stones-moves-count {
  font-size: clamp(1.2rem, 3.4vmin, 1.8rem);
  color: #e9ddff;
  text-shadow: 0 2px 5px #000;
}
.stones-btn {
  padding: 0.45rem 1.1rem;
  border-radius: 8px;
  border: 1px solid rgba(120, 240, 224, 0.5);
  background: linear-gradient(180deg, rgba(46, 120, 114, 0.9), rgba(24, 70, 66, 0.9));
  color: #eafffb;
  font-family: 'Cinzel', Georgia, serif;
  font-size: clamp(0.78rem, 2vmin, 0.98rem);
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.1s ease;
}
.stones-btn:hover { background: linear-gradient(180deg, rgba(62, 158, 150, 0.95), rgba(32, 92, 88, 0.95)); }
.stones-btn:active { transform: scale(0.96); }
.stones-btn.ghost {
  border-color: rgba(140, 128, 170, 0.45);
  background: rgba(40, 36, 52, 0.7);
  color: #d8cfe8;
}
.stones-btn.ghost:hover { background: rgba(60, 54, 78, 0.85); }
.stones-close {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 1px solid rgba(160, 150, 190, 0.4);
  background: rgba(30, 26, 40, 0.7);
  color: #e0d8f0;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s ease;
}
.stones-close:hover { background: rgba(80, 40, 46, 0.85); }
.stones-win-fade-enter-active,
.stones-win-fade-leave-active { transition: opacity 0.3s ease; }
.stones-win-fade-enter-from,
.stones-win-fade-leave-to { opacity: 0; }
</style>
