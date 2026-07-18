<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { floorMap, FIELD } from '@/game/data/maps'
import { exploredGrid, fogVersion } from '@/game/systems/dungeonFog'
import { prependBaseUrl } from '@/utils/function'

/**
 * MiniMap — a minimalistic always-on corner radar for the dungeon.
 *
 * It renders the floor's registered parchment plan (`map-floorN`) MASKED by the
 * fog-of-war grid: only cells the player has walked near show the terrain, the
 * rest stays dark. That is the whole point — the unexplored maze (and every
 * monster lurking in it) stays hidden until you go there. A small arrow shows
 * the player's live position + facing (north-up, world −z = up), read from props
 * the scene updates each tick. No monster dots: the fog is doing the hiding.
 */
const props = defineProps<{
  floor: number
  /** Live player pose, pushed from DungeonScene's tick. */
  x: number
  z: number
  yaw: number
}>()

const def = computed(() => floorMap(props.floor))
const canvasRef = ref<HTMLCanvasElement | null>(null)

const RES = 220 // internal canvas resolution (square)
let img: HTMLImageElement | null = null
let imgReady = false
// the floor plan drawn into the FIELD sub-rect, at canvas resolution (cached)
let mapLayer: HTMLCanvasElement | null = null
// the map masked to explored cells only (rebuilt when the fog grid changes)
let revealLayer: HTMLCanvasElement | null = null
let revealBuiltAt = -1

const loadImage = (): void => {
  const d = def.value
  imgReady = false
  mapLayer = null
  revealLayer = null
  revealBuiltAt = -1
  if (!d) return
  const im = new Image()
  im.onload = () => {
    img = im
    imgReady = true
    buildMapLayer()
    draw()
  }
  im.src = prependBaseUrl(`/images/dream/${d.texture}.2x.png`)
}

// Draw the FIELD region of the parchment stretched to the whole canvas, so the
// floor's world bounds fill the minimap edge-to-edge.
const buildMapLayer = (): void => {
  if (!img) return
  const c = document.createElement('canvas')
  c.width = RES
  c.height = RES
  const g = c.getContext('2d')!
  const sw = img.width
  const sh = img.height
  g.drawImage(img, FIELD.x * sw, FIELD.y * sh, FIELD.w * sw, FIELD.h * sh, 0, 0, RES, RES)
  mapLayer = c
}

// Rebuild the explored-only layer: the map, then destination-in the fog mask.
const buildRevealLayer = (): void => {
  if (!mapLayer || !def.value) return
  const grid = exploredGrid(props.floor)
  if (!grid) return
  // a tiny grid-sized mask: opaque where explored; scaled up with smoothing so
  // the revealed edge feathers softly instead of hard blocks.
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

  const c = document.createElement('canvas')
  c.width = RES
  c.height = RES
  const g = c.getContext('2d')!
  g.drawImage(mapLayer, 0, 0)
  g.globalCompositeOperation = 'destination-in'
  g.imageSmoothingEnabled = true
  g.drawImage(mask, 0, 0, RES, RES)
  g.globalCompositeOperation = 'source-over'
  revealLayer = c
  revealBuiltAt = fogVersion()
}

const draw = (): void => {
  const canvas = canvasRef.value
  const d = def.value
  if (!canvas || !d || !imgReady) return
  const g = canvas.getContext('2d')
  if (!g) return
  if (revealBuiltAt !== fogVersion() || !revealLayer) buildRevealLayer()

  g.clearRect(0, 0, RES, RES)
  // fog base — the unexplored dark
  g.fillStyle = '#0b0906'
  g.fillRect(0, 0, RES, RES)
  if (revealLayer) g.drawImage(revealLayer, 0, 0)

  // player marker: world (x,z) → minimap px (north-up, z0 at top)
  const b = d.world
  const u = Math.max(0, Math.min(1, (props.x - b.x0) / (b.x1 - b.x0)))
  const v = Math.max(0, Math.min(1, (props.z - b.z0) / (b.z1 - b.z0)))
  const px = u * RES
  const py = v * RES
  g.save()
  g.translate(px, py)
  g.rotate(-props.yaw) // screen CW-positive vs world CCW yaw; yaw 0 → points up
  g.beginPath()
  g.moveTo(0, -8)
  g.lineTo(5.5, 6)
  g.lineTo(0, 3)
  g.lineTo(-5.5, 6)
  g.closePath()
  g.fillStyle = '#ffd15a'
  g.strokeStyle = '#2a0806'
  g.lineWidth = 1.6
  g.stroke()
  g.fill()
  g.restore()
}

onMounted(() => {
  loadImage()
  draw()
})
watch(() => props.floor, () => loadImage())
// each tick the scene pushes a fresh pose → redraw (also picks up fog growth)
watch(() => [props.x, props.z, props.yaw], () => draw())
</script>

<template lang="pug">
.minimap(v-if="def")
  canvas.minimap-canvas(ref="canvasRef" :width="RES" :height="RES")
</template>

<style scoped>
.minimap {
  position: absolute;
  top: calc(2.6rem + env(safe-area-inset-top, 0px));
  left: calc(1rem + env(safe-area-inset-left, 0px));
  width: 20vmin;
  height: 20vmin;
  max-width: 168px;
  max-height: 168px;
  min-width: 108px;
  min-height: 108px;
  pointer-events: none;
  border-radius: 10px;
  padding: 4px;
  background: linear-gradient(160deg, rgba(58, 40, 18, 0.82), rgba(24, 16, 8, 0.82));
  border: 1px solid rgba(120, 92, 48, 0.55);
  box-shadow: 0 0.4rem 1rem rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(0, 0, 0, 0.4);
}
.minimap-canvas {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: 7px;
  image-rendering: auto;
}
</style>
