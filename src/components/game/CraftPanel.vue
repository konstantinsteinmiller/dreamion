<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { recipesForStation, type StationKind } from '@/game/data/recipes'
import { countOf } from '@/game/systems/inventory'
import { canCraft, craft } from '@/game/systems/crafting'
import { knowsRecipe } from '@/game/systems/cookbook'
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

/**
 * The station's recipes, MINUS the scroll-taught ones the player has not read.
 * Deliberately different from the talent gate below: a locked talent is shown
 * greyed with a "Requires X" note because the player knows the craft exists and
 * needs a goal; an unlearned recipe is a secret — listing it would spoil a
 * scroll they haven't found. Hiding it here also keeps `blockedBy` honest, since
 * every lookup in this file goes through `recipes` and simply can't find one.
 */
const recipes = computed(() =>
  props.station ? recipesForStation(props.station).filter((r) => !r.learned || knowsRecipe(r.id)) : []
)
const craftable = (recipeId: string): boolean => {
  const r = recipes.value.find((x) => x.id === recipeId)
  return !!r && props.station !== null && canCraft(r, props.station).ok
}

/** Why a recipe is greyed out, when the inputs alone can't show it. A missing
 *  INPUT is already legible (the count renders red), but a missing TALENT or
 *  MAGIC CIRCLE is invisible: you stand at the rack holding 3/3 skins and the
 *  button is simply dead. Name the gate instead. Tiered talents (armourCraft
 *  1-3) append the tier, so "Requires Armourer 2" reads honestly at the medium
 *  recipe; a rune recipe above the player's circle reads "Requires Circle N". */
const blockedBy = (recipeId: string): string | null => {
  const r = recipes.value.find((x) => x.id === recipeId)
  if (!r || !props.station) return null
  const res = canCraft(r, props.station)
  if (res.ok) return null
  if (res.reason === 'circle' && r.circle !== undefined) {
    return t('dream.craft.needCircle', { circle: r.circle })
  }
  if (res.reason === 'talent' && r.talent) {
    const name = t(`dream.talents.${r.talent.id}`)
    return t('dream.craft.needTalent', { talent: r.talent.min > 1 ? `${name} ${r.talent.min}` : name })
  }
  return null
}

const doCraft = (recipeId: string): void => {
  if (!props.station) return
  const res = craft(recipeId, props.station)
  if (res.ok) {
    playSound('level-up', 0.05)
    emit('crafted', `+${res.count} ${nameOf(res.output)}`)
  }
}
</script>

<template lang="pug">
  Transition(name="cr-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/50")
      div.cr-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-md")
        div.cr-title(:class="station === 'scrollDesk' ? 'cr-title--scroll' : station === 'runeShrine' ? 'cr-title--rune' : ''")
          span.cr-quill(v-if="station === 'scrollDesk'") ✒
          span.cr-rune(v-if="station === 'runeShrine'") ᚱ
          span {{ stationName }}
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
            //- yield: how many units one craft produces (hidden for 1 — no noise)
            span.cr-count.cr-yield(v-if="r.output.count > 1") ×{{ r.output.count }}
          div.cr-locked.cr-unmet(v-if="blockedBy(r.id)") {{ blockedBy(r.id) }}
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

// scroll-writing gets a distinct, tasteful header: a parchment-tinted strip
// behind the title with a quill glyph. Presentation-only, gated on the station
// kind — the recipe list below is the shared component, unchanged.
.cr-title--scroll
  display: flex
  align-items: center
  gap: 0.4rem
  color: #3a2a14
  background: linear-gradient(180deg, rgba(226, 207, 158, 0.96), rgba(196, 172, 120, 0.96))
  border: 1px solid rgba(90, 60, 24, 0.5)
  border-radius: 0.3rem
  padding: 0.3rem 0.55rem
  text-shadow: 0 1px 0 rgba(255, 245, 210, 0.6)

.cr-quill
  font-size: 1rem
  line-height: 1
  color: #5a3a1c
  text-shadow: none

// the rune shrine's header: the mage tower's violet with a raidho rune glyph —
// presentation-only, gated on the station kind like the scroll strip above.
.cr-title--rune
  display: flex
  align-items: center
  gap: 0.4rem
  color: #e6dcff
  background: linear-gradient(180deg, rgba(74, 48, 128, 0.96), rgba(44, 28, 82, 0.96))
  border: 1px solid rgba(139, 91, 255, 0.55)
  border-radius: 0.3rem
  padding: 0.3rem 0.55rem
  text-shadow: 0 1px 0 rgba(20, 10, 40, 0.8)

.cr-rune
  font-size: 1rem
  line-height: 1
  color: #b99aff
  text-shadow: 0 0 6px rgba(139, 91, 255, 0.8)

.cr-text, .cr-name, .cr-count
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.cr-count
  font-size: 0.66rem

// the output yield reads as a bonus, not a requirement — gold like the title
.cr-yield
  color: #e8b23a

.cr-unmet
  color: #ff6a5a

// the talent note wraps onto its own line under the inputs → output row
.cr-locked
  flex: 1 0 100%
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.66rem
  text-align: left
  margin-top: 0.15rem
  text-shadow: 1px 1px 0 #000

.cr-arrow
  color: #e8b23a
  font-weight: 700
  margin: 0 0.3rem

.cr-recipe
  display: flex
  flex-wrap: wrap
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
