<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { mapById, FIELD } from '@/game/data/maps'
import { exploredGrid } from '@/game/systems/dungeonFog'
import { prependBaseUrl } from '@/utils/function'

/**
 * Gothic-2-style parchment map. Shown full-screen with the current area's map
 * texture and a contrasty arrow at the player's registered position, rotated to
 * the way they face. `pose` is captured at open time (the game is paused while a
 * panel is open, so a live feed isn't needed — you stand still to read the map,
 * exactly like Gothic 2). See `maps.ts` for the world→pixel registration.
 */
const props = defineProps<{
  open: boolean
  mapId: string | null
  /** Player pose captured when the map was opened. */
  pose: { x: number; z: number; yaw: number }
  /** Live world bounds from the running scene (overrides the authored bounds so
   *  the transform can't drift from the art if a floor's extent changes). */
  worldBounds?: { x0: number; z0: number; x1: number; z1: number } | null
}>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const def = computed(() => (props.mapId ? mapById(props.mapId) : undefined))
// full-screen hero image → always the crispest LOD
const src = computed(() => (def.value ? prependBaseUrl(`/images/dream/${def.value.texture}.4x.png`) : ''))
const title = computed(() => (def.value ? t(`dream.map.${def.value.labelKey}`) : ''))

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

// world (x,z) → percentage position within the displayed image
const toPct = (x: number, z: number): { left: number; top: number } => {
  const d = def.value!
  const b = props.worldBounds ?? d.world
  const u = clamp01((x - b.x0) / (b.x1 - b.x0))
  const v = clamp01((z - b.z0) / (b.z1 - b.z0))
  return { left: (d.imgRect.x + u * d.imgRect.w) * 100, top: (d.imgRect.y + v * d.imgRect.h) * 100 }
}

// registered arrow position as a % of the displayed image
const arrow = computed(() => {
  if (!def.value) return { left: '50%', top: '50%', rot: 0 }
  const p = toPct(props.pose.x, props.pose.z)
  // map up = world -z; facing (-sin yaw,-cos yaw) → yaw 0 faces -z (up).
  // screen rotation is clockwise-positive, world yaw turns CCW, so negate.
  const rot = -props.pose.yaw * (180 / Math.PI)
  return { left: `${p.left}%`, top: `${p.top}%`, rot }
})

const labels = computed(() =>
  (def.value?.landmarks ?? []).map((lm) => {
    const p = toPct(lm.x, lm.z)
    return { text: t(`dream.map.lm.${lm.key}`), left: `${p.left}%`, top: `${p.top}%` }
  })
)

// ── FOG OF WAR on the full DUNGEON floor map ─────────────────────────────────
// Buying a floor plan doesn't hand you the whole labyrinth: the same explored
// grid that drives the minimap masks this parchment too, so only ground you've
// actually walked shows through. Town maps are never fogged. The game is paused
// while the map is open, so the mask is a one-shot build on open (no live loop).
const FOG_RES = 640
const fogCanvas = ref<HTMLCanvasElement | null>(null)
const fogged = computed(() => props.open && def.value?.scene === 'dungeon' && def.value?.floor != null)

const drawFog = (): void => {
  const canvas = fogCanvas.value
  const d = def.value
  if (!canvas || !d || d.floor == null) return
  const g = canvas.getContext('2d')
  if (!g) return
  const W = FOG_RES
  g.clearRect(0, 0, W, W)
  // dark curtain over just the playfield (FIELD) — leave the parchment border
  const fx = FIELD.x * W
  const fy = FIELD.y * W
  const fw = FIELD.w * W
  const fh = FIELD.h * W
  g.fillStyle = 'rgba(9, 7, 4, 0.94)'
  g.fillRect(fx, fy, fw, fh)

  const grid = exploredGrid(d.floor)
  if (!grid) return
  // punch explored cells out of the curtain (soft-edged via scaled smoothing)
  const mask = document.createElement('canvas')
  mask.width = grid.cols
  mask.height = grid.rows
  const mg = mask.getContext('2d')!
  const id = mg.createImageData(grid.cols, grid.rows)
  for (let i = 0; i < grid.cells.length; i++) {
    if (grid.cells[i]) {
      id.data[i * 4 + 0] = 255
      id.data[i * 4 + 1] = 255
      id.data[i * 4 + 2] = 255
      id.data[i * 4 + 3] = 255
    }
  }
  mg.putImageData(id, 0, 0)
  g.globalCompositeOperation = 'destination-out'
  g.imageSmoothingEnabled = true
  g.drawImage(mask, fx, fy, fw, fh)
  g.globalCompositeOperation = 'source-over'
}

// rebuild whenever the overlay opens (or the map/floor changes while open)
watch([() => props.open, () => props.mapId], async () => {
  if (!fogged.value) return
  await nextTick()
  drawFog()
}, { immediate: true })
</script>

<template lang="pug">
transition(name="map-fade")
  .map-overlay(v-if="open" @click="emit('close')")
    .map-frame(@click.stop)
      .map-title {{ title }}
      .map-imgwrap
        img.map-img(:src="src" :alt="title" draggable="false")
        //- fog of war (dungeon floors only): dark curtain over unexplored ground
        canvas.map-fog(v-if="fogged" ref="fogCanvas" :width="FOG_RES" :height="FOG_RES")
        //- registered place names, drawn as crisp i18n text over the ink art
        .map-label(v-for="(lb, i) in labels" :key="i" :style="{ left: lb.left, top: lb.top }") {{ lb.text }}
        //- the player marker: a bright arrow with a dark halo for contrast
        .map-arrow(:style="{ left: arrow.left, top: arrow.top, transform: `translate(-50%,-50%) rotate(${arrow.rot}deg)` }")
          svg(viewBox="0 0 24 24" width="34" height="34")
            path(d="M12 1 L20 21 L12 16 L4 21 Z" fill="#e8281e" stroke="#2a0806" stroke-width="1.6" stroke-linejoin="round")
            path(d="M12 4 L17 18 L12 15 Z" fill="#ffd15a")
      .map-hint {{ t('dream.map.close') }}
</template>

<style scoped>
.map-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(ellipse at center, rgba(6, 4, 2, 0.72), rgba(2, 1, 0, 0.9));
  cursor: pointer;
}
.map-frame {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  cursor: default;
}
.map-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: clamp(1.1rem, 3.2vmin, 2rem);
  letter-spacing: 0.08em;
  color: #f3e4c0;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9), 0 0 2px #000;
}
.map-imgwrap {
  position: relative;
  width: min(88vmin, 88vw);
  height: min(88vmin, 88vw);
  filter: drop-shadow(0 1.4rem 2.4rem rgba(0, 0, 0, 0.75));
}
.map-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: auto;
  user-select: none;
}
.map-fog {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  image-rendering: auto;
}
.map-label {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
  white-space: nowrap;
  font-family: 'Cinzel', Georgia, serif;
  font-size: clamp(0.5rem, 1.35vmin, 0.85rem);
  font-weight: 600;
  letter-spacing: 0.02em;
  color: #3a2410;
  text-shadow: 0 0 2px rgba(240, 226, 190, 0.95), 0 1px 1px rgba(240, 226, 190, 0.9), 0 0 4px rgba(240, 226, 190, 0.7);
}
.map-arrow {
  position: absolute;
  pointer-events: none;
  filter: drop-shadow(0 0 4px rgba(0, 0, 0, 0.85));
  animation: map-pulse 1.4s ease-in-out infinite;
}
@keyframes map-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.72; }
}
.map-hint {
  font-family: Georgia, serif;
  font-size: 0.85rem;
  color: rgba(243, 228, 192, 0.72);
  text-shadow: 0 1px 3px #000;
}
.map-fade-enter-active,
.map-fade-leave-active { transition: opacity 0.22s ease; }
.map-fade-enter-from,
.map-fade-leave-to { opacity: 0; }
.map-fade-enter-active .map-frame { transition: transform 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.2); }
.map-fade-enter-from .map-frame { transform: scale(0.92); }
</style>
