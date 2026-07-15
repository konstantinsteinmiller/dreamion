<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { recipesForStation, type StationKind } from '@/game/data/recipes'
import { countOf } from '@/game/systems/inventory'
import { canCraft, craft } from '@/game/systems/crafting'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import useSounds from '@/use/useSound'

/**
 * Crafting station panel — lists the recipes for the active station kind
 * (forge/anvil/grindstone/alchemy/cauldron), showing each recipe's inputs
 * (dimmed when the player lacks them) and its output. Clicking a craftable
 * recipe consumes the inputs and yields the product.
 */

const props = defineProps<{ open: boolean; station: StationKind | null; stationName: string }>()
const emit = defineEmits<{ close: []; crafted: [text: string] }>()

const { t } = useI18n()
const { playSound } = useSounds()

const iconSrc = (id: string): string => {
  const def = itemDef(id)
  return prependBaseUrl(`/images/dream/item-${def?.icon ?? 'gold'}${detailAssetSuffix.value}.png`)
}
const nameOf = (id: string): string => {
  const def = itemDef(id)
  return def ? t(`dream.items.${def.nameKey}`) : id
}

const recipes = computed(() => (props.station ? recipesForStation(props.station) : []))
const craftable = (recipeId: string): boolean => {
  const r = recipes.value.find((x) => x.id === recipeId)
  return !!r && props.station !== null && canCraft(r, props.station).ok
}

const doCraft = (recipeId: string): void => {
  if (!props.station) return
  const res = craft(recipeId, props.station)
  if (res.ok) {
    playSound('level-up', 0.05)
    emit('crafted', `+ ${nameOf(res.output)}`)
  }
}
</script>

<template lang="pug">
  Transition(name="cr-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/50")
      div.cr-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-md")
        div.cr-title {{ stationName }}
        div.cr-text.opacity-60.text-center.py-3(v-if="recipes.length === 0") {{ t('dream.craft.nothing') }}
        button.cr-recipe(
          v-for="r in recipes"
          :key="r.id"
          :disabled="!craftable(r.id)"
          @click="doCraft(r.id)"
        )
          div.flex.items-center.gap-2
            span.flex.items-center.gap-1(v-for="inp in r.inputs" :key="inp.id")
              img.cr-icon(:src="iconSrc(inp.id)" :alt="nameOf(inp.id)" :class="countOf(inp.id) < inp.count ? 'cr-missing' : ''")
              span.cr-name(:class="countOf(inp.id) < inp.count ? 'cr-unmet' : ''") {{ nameOf(inp.id) }}
              span.cr-count(:class="countOf(inp.id) < inp.count ? 'cr-unmet' : ''") {{ countOf(inp.id) }}/{{ inp.count }}
          span.cr-arrow →
          div.flex.items-center.gap-1
            img.cr-icon(:src="iconSrc(r.output.id)" :alt="nameOf(r.output.id)")
            span.cr-name {{ nameOf(r.output.id) }}
        button.cr-btn.mt-1(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.cr-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.98), rgba(9, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.cr-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.95rem
  text-shadow: 1px 1px 0 #000

.cr-text, .cr-name, .cr-count
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.cr-count
  font-size: 0.66rem

.cr-unmet
  color: #ff6a5a

.cr-arrow
  color: #e8b23a
  font-weight: 700
  margin: 0 0.3rem

.cr-recipe
  display: flex
  align-items: center
  justify-content: space-between
  width: 100%
  padding: 0.35rem 0.5rem
  border-radius: 0.3rem
  border: 1px solid rgba(255, 255, 255, 0.12)
  cursor: pointer
  &:hover:not(:disabled)
    background: rgba(232, 178, 58, 0.12)
    border-color: rgba(232, 178, 58, 0.4)
  &:disabled
    opacity: 0.45
    cursor: not-allowed

.cr-icon
  width: 1.3rem
  height: 1.3rem
  image-rendering: pixelated

.cr-missing
  filter: grayscale(1) brightness(0.6)

.cr-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.3rem 0.7rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)

.cr-fade-enter-active, .cr-fade-leave-active
  transition: opacity 0.2s ease
.cr-fade-enter-from, .cr-fade-leave-to
  opacity: 0
</style>
