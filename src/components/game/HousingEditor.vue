<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { thumbCache, ensureThumbnails } from '@/dream/thumbnails'
import { housingCatalog, housingSelected, availableFurniture, ownedFurniture, activeHouseId, housingVersion } from '@/game/systems/housing'

/**
 * The HousingEditor — a scoped clone of the level-editor palette that appears
 * when the player is inside a house they own + have furnished. The palette is
 * the furniture they have PURCHASED (available count = bought − placed); placing
 * decrements it, removing recycles it. Same keys/flow as the level editor
 * (place-where-you-look, F grab, G drop, Q/E rotate, X delete), confined to the
 * house interior. Emits `close` to dismiss.
 */
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

onMounted(() => ensureThumbnails())

const items = computed(() => (housingVersion.value, housingCatalog()))
const select = (propId: string): void => { housingSelected.value = propId }
const selectedName = computed(() => {
  const f = housingCatalog().find((x) => x.propId === housingSelected.value)
  return f ? t(`dream.housing.furniture.${f.nameKey}`) : '—'
})
const avail = (propId: string): number => (housingVersion.value, availableFurniture(activeHouseId.value, propId))
const owned = (propId: string): number => (housingVersion.value, ownedFurniture(activeHouseId.value, propId))
</script>

<template lang="pug">
.he-panel.pointer-events-auto
  .he-head
    span.he-title 🏠 {{ t('dream.housing.editorTitle') }}
    button.he-close(@click="emit('close')" @pointerdown.stop) ✕
  .he-sel {{ t('dream.housing.selected') }}: #[b {{ selectedName }}]
  .he-hint
    | #[b G] {{ t('dream.housing.place') }} · #[b F] {{ t('dream.housing.grab') }}
    br
    | #[b X] {{ t('dream.housing.remove') }} · #[b Q]/#[b E] {{ t('dream.housing.rotate') }}
  .he-list
    button.he-item(v-for="f in items" :key="f.propId" :class="{ sel: f.propId === housingSelected, out: avail(f.propId) <= 0 }" @click="select(f.propId)")
      img.he-thumb(v-if="thumbCache[f.propId]" :src="thumbCache[f.propId]" alt="" draggable="false")
      span.he-thumb.he-thumb-ph(v-else)
      span.he-item-name {{ t(`dream.housing.furniture.${f.nameKey}`) }}
      span.he-item-count {{ avail(f.propId) }}/{{ owned(f.propId) }}
  .he-foot {{ t('dream.housing.closeHint') }}
</template>

<style scoped lang="sass">
.he-panel
  position: absolute
  top: calc(0.75rem + env(safe-area-inset-top,0px))
  left: calc(0.75rem + env(safe-area-inset-left,0px))
  width: 15rem
  max-height: 78vh
  display: flex
  flex-direction: column
  background: rgba(22, 16, 12, 0.94)
  border: 1px solid #6a5330
  border-radius: 6px
  padding: 0.5rem
  font-family: 'Courier New', ui-monospace, monospace
  color: #e8e2d0
  z-index: 50
.he-head
  display: flex
  justify-content: space-between
  align-items: center
  margin-bottom: 0.35rem
.he-title
  font-weight: 700
  font-size: 0.82rem
  color: #e8b23a
.he-close
  background: transparent
  border: 1px solid rgba(255,255,255,0.2)
  border-radius: 4px
  color: #e8e2d0
  font-size: 0.7rem
  padding: 0.05rem 0.35rem
  cursor: pointer
  &:hover
    background: rgba(255,255,255,0.1)
.he-sel
  font-size: 0.72rem
  color: #f3e4c0
  margin-bottom: 0.15rem
.he-hint
  font-size: 0.64rem
  color: #b09a70
  margin-bottom: 0.4rem
.he-list
  overflow-y: auto
  display: flex
  flex-direction: column
  gap: 2px
.he-item
  display: flex
  align-items: center
  text-align: left
  background: #221a12
  border: 1px solid transparent
  border-radius: 3px
  color: #e0d6c2
  font-family: inherit
  font-size: 0.7rem
  padding: 0.22rem 0.4rem
  cursor: pointer
  &:hover
    background: #2c2216
  &.sel
    background: #4a3a1c
    border-color: #caa23a
  &.out
    opacity: 0.45
.he-thumb
  width: 1.9rem
  height: 1.9rem
  flex: 0 0 auto
  margin-right: 0.45rem
  border-radius: 3px
  background: #120d08
  object-fit: contain
  image-rendering: auto
.he-thumb-ph
  display: inline-block
.he-item-name
  flex: 1 1 auto
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
.he-item-count
  flex: 0 0 auto
  font-size: 0.66rem
  color: #9fd6a8
.he-foot
  font-size: 0.62rem
  color: #8fa0a0
  margin-top: 0.35rem
</style>
