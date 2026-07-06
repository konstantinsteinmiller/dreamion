<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { mobsiStore, takeLoot, takeAllLoot } from '@/game/systems/mobsi'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import useSounds from '@/use/useSound'

/** Chest contents — G2's container transfer screen reduced to its loot
 *  half (we have no NPC-facing containers yet): item rows with icons,
 *  Take / Take-all. */

const props = defineProps<{ open: boolean; mobsiId: string | null; titleKey?: string }>()
const emit = defineEmits<{ close: []; taken: [text: string] }>()

const { t } = useI18n()
const { playSound } = useSounds()

const loot = computed(() => {
  if (!props.mobsiId) return []
  return mobsiStore.value[props.mobsiId]?.loot ?? []
})

const iconSrc = (id: string): string => {
  const def = itemDef(id)
  return prependBaseUrl(`/images/dream/item-${def?.icon ?? 'gold'}${detailAssetSuffix.value}.png`)
}
const nameOf = (id: string): string => {
  const def = itemDef(id)
  return def ? t(`dream.items.${def.nameKey}`) : id
}

const take = (id: string): void => {
  if (!props.mobsiId) return
  const entry = loot.value.find((e) => e.id === id)
  if (takeLoot(props.mobsiId, id) && entry) {
    playSound('level-up', 0.04)
    emit('taken', `+ ${nameOf(id)}${entry.count > 1 ? ` (${entry.count})` : ''}`)
  }
}

const takeAll = (): void => {
  if (!props.mobsiId) return
  if (takeAllLoot(props.mobsiId) > 0) playSound('level-up', 0.05)
  emit('close')
}

const onKey = (e: KeyboardEvent): void => {
  if (!props.open) return
  if (e.code === 'Escape') emit('close')
  else if (e.code === 'KeyE' || e.code === 'Enter') takeAll()
  else return
  e.preventDefault()
  e.stopPropagation()
}
onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template lang="pug">
  Transition(name="ct-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/50")
      div.ct-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-xs")
        div.ct-title {{ t(titleKey || 'dream.mobsi.chest') }}
        div.ct-text.opacity-60.text-center.py-3(v-if="loot.length === 0") {{ t('dream.mobsi.empty') }}
        div.flex.items-center.gap-2(v-for="entry in loot" :key="entry.id")
          img.ct-icon(:src="iconSrc(entry.id)" :alt="nameOf(entry.id)")
          span.ct-text.flex-1 {{ nameOf(entry.id) }}
            span.opacity-70(v-if="entry.count > 1")  ×{{ entry.count }}
          button.ct-btn(@click="take(entry.id)") {{ t('dream.mobsi.take') }}
        div.flex.gap-2.mt-1
          button.ct-btn.flex-1(v-if="loot.length" @click="takeAll") [E] {{ t('dream.mobsi.takeAll') }}
          button.ct-btn.flex-1(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.ct-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.97), rgba(9, 8, 14, 0.98))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.ct-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.95rem
  text-shadow: 1px 1px 0 #000

.ct-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.ct-icon
  width: 1.6rem
  height: 1.6rem
  image-rendering: pixelated

.ct-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.25rem 0.6rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:active
    transform: scale(0.95)

.ct-fade-enter-active, .ct-fade-leave-active
  transition: opacity 0.2s ease
.ct-fade-enter-from, .ct-fade-leave-to
  opacity: 0
</style>
