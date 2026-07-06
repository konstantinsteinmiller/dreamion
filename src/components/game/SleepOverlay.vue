<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** Bed rest prompt — pick a wake hour; the scene advances the clock + heals
 *  and plays a fade. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; sleep: [hour: number] }>()
const { t } = useI18n()
const HOURS = [6, 8, 12, 20]
</script>

<template lang="pug">
  Transition(name="sl-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[105] bg-black/70")
      div.sl-panel.flex.flex-col.items-center.gap-3.px-6.py-5
        div.sl-title {{ t('dream.craft.sleepTitle') }}
        div.flex.gap-2
          button.sl-btn(v-for="h in HOURS" :key="h" @click="emit('sleep', h)") {{ h }}:00
        button.sl-btn.sl-dim(@click="emit('close')") {{ t('cancel') }}
</template>

<style scoped lang="sass">
.sl-panel
  background: linear-gradient(180deg, rgba(16, 14, 24, 0.98), rgba(8, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem

.sl-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.95rem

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

.sl-dim
  font-size: 0.72rem
  opacity: 0.75

.sl-fade-enter-active, .sl-fade-leave-active
  transition: opacity 0.25s ease
.sl-fade-enter-from, .sl-fade-leave-to
  opacity: 0
</style>
