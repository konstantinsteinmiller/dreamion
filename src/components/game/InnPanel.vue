<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { goldCount } from '@/game/systems/inventory'
import { hasGuestPass, INN_NIGHT_COST, INN_PASS_COST } from '@/game/systems/guild'

/**
 * The Adventurers' Guild INN — pay to rest at a bunk: 20 gold a night, or 200
 * gold for a permanent stay (free rest thereafter). Permanent guests skip
 * straight to the sleep screen.
 */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; night: []; pass: [] }>()
const { t } = useI18n()
</script>

<template lang="pug">
  Transition(name="inn-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/60" @click.self="emit('close')")
      div.inn-panel.flex.flex-col.gap-3.px-5.py-4(class="w-full max-w-sm")
        div.inn-title 🛏 {{ t('dream.inn.title') }}
        div.inn-gold {{ t('dream.inn.gold', { n: goldCount }) }}
        template(v-if="hasGuestPass")
          div.inn-text {{ t('dream.inn.member') }}
          button.inn-btn.inn-gold-btn(@click="emit('night')") {{ t('dream.inn.rest') }}
        template(v-else)
          div.inn-text {{ t('dream.inn.blurb') }}
          button.inn-btn(:disabled="goldCount < INN_NIGHT_COST" @click="emit('night')") {{ t('dream.inn.night', { n: INN_NIGHT_COST }) }}
          button.inn-btn.inn-gold-btn(:disabled="goldCount < INN_PASS_COST" @click="emit('pass')") {{ t('dream.inn.pass', { n: INN_PASS_COST }) }}
        button.inn-btn.inn-ghost(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.inn-panel
  background: linear-gradient(180deg, rgba(24, 19, 14, 0.99), rgba(12, 9, 7, 0.99))
  border: 2px solid rgba(202, 162, 58, 0.5)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.75)
  font-family: 'Courier New', ui-monospace, monospace
*
  font-family: 'Courier New', ui-monospace, monospace
.inn-title
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000
.inn-gold
  font-size: 0.8rem
  color: #caa23a
.inn-text
  font-size: 0.8rem
  color: #e8e2d0
  line-height: 1.4
.inn-btn
  font-size: 0.82rem
  font-weight: 700
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(202, 162, 58, 0.45)
  border-radius: 0.35rem
  padding: 0.45rem 0.7rem
  cursor: pointer
  &:hover:not(:disabled)
    background: rgba(90, 72, 40, 0.9)
  &:disabled
    opacity: 0.4
    cursor: not-allowed
.inn-gold-btn
  background: rgba(120, 92, 30, 0.9)
  border-color: #f6d879
.inn-ghost
  background: transparent
  border-color: rgba(255,255,255,0.18)
.inn-fade-enter-active, .inn-fade-leave-active
  transition: opacity 0.2s ease
.inn-fade-enter-from, .inn-fade-leave-to
  opacity: 0
</style>
