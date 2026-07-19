<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** Bed rest prompt — pick a wake time (named part-of-day, or a custom hour via
 *  the slider); the scene advances the clock, regenerates HP + mana and plays a
 *  fade. Rest is the primary heal (50% max HP + mana per started hour). */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; sleep: [hour: number] }>()
const { t } = useI18n()

// named wake points → hour of day
const PARTS = [
  { key: 'sleepMorning', hour: 6 },
  { key: 'sleepAfternoon', hour: 13 },
  { key: 'sleepEvening', hour: 20 },
  { key: 'sleepMidnight', hour: 0 }
]
const customHour = ref(8)
</script>

<template lang="pug">
  Transition(name="sl-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[105] bg-black/70" @click="emit('close')")
      div.sl-panel.flex.flex-col.items-center.gap-3.px-6.py-5(@click.stop)
        div.sl-title {{ t('dream.craft.sleepTitle') }}
        //- named part-of-day buttons
        div.sl-grid
          button.sl-btn(v-for="p in PARTS" :key="p.key" @click="emit('sleep', p.hour)") {{ t(`dream.craft.${p.key}`) }}
        //- custom wake hour: slider + confirm
        div.sl-custom.flex.flex-col.items-stretch.gap-2
          input.sl-slider(type="range" min="0" max="23" step="1" v-model.number="customHour")
          button.sl-btn.sl-go(@click="emit('sleep', customHour)") {{ t('dream.craft.sleepUntilN', { h: String(customHour).padStart(2, '0') }) }}
        button.sl-btn.sl-dim(@click="emit('close')") {{ t('cancel') }}
</template>

<style scoped lang="sass">
.sl-panel
  background: linear-gradient(180deg, rgba(16, 14, 24, 0.98), rgba(8, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  min-width: 17rem

.sl-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.95rem

.sl-grid
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 0.5rem
  width: 100%

.sl-custom
  width: 100%
  padding-top: 0.4rem
  border-top: 1px solid rgba(232, 178, 58, 0.2)

.sl-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.4rem 0.9rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)

.sl-go
  color: #f3e4c0

// warm amber slider on the dark panel
.sl-slider
  -webkit-appearance: none
  appearance: none
  width: 100%
  height: 0.4rem
  border-radius: 0.3rem
  background: rgba(232, 178, 58, 0.25)
  outline: none
  &::-webkit-slider-thumb
    -webkit-appearance: none
    appearance: none
    width: 1rem
    height: 1rem
    border-radius: 50%
    background: #e8b23a
    border: 1px solid #2a2010
    cursor: pointer
  &::-moz-range-thumb
    width: 1rem
    height: 1rem
    border-radius: 50%
    background: #e8b23a
    border: 1px solid #2a2010
    cursor: pointer

.sl-dim
  font-size: 0.72rem
  opacity: 0.75

.sl-fade-enter-active, .sl-fade-leave-active
  transition: opacity 0.25s ease
.sl-fade-enter-from, .sl-fade-leave-to
  opacity: 0
</style>
