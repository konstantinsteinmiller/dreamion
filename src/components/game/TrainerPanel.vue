<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { playerStats, type SkillId } from '@/game/stats'
import type { TrainerOffer, TrainerInfo } from '@/game/data/trainers'
import {
  train,
  learnCircle,
  learnTalent,
  learnRecipeForLp,
  trainingCost,
  circleCost,
  type TrainableAttribute
} from '@/game/systems/progression'
import { recipeDef } from '@/game/data/recipes'
import { itemDef } from '@/game/data/items'
import { knowsRecipe } from '@/game/systems/cookbook'
import { isApprenticeOf, type MasterId } from '@/game/systems/apprentice'
import { gameEvents } from '@/game/events'

/**
 * Trainer menu — the learning screen a teacher hands you off to.
 *
 * It is no longer reached by walking up to an NPC: you TALK to them, pick
 * "Can you teach me something?", they answer, and their DIA emits
 * `trainer:open` in `onFinished`, which is what shows this panel (the Gothic-2
 * flow — see `src/game/data/trainers.ts`).
 *
 * Shows live LP costs from the tier table; +5 bundles display the
 * transaction-START price, so the documented threshold-leap is visible to the
 * player. Offers + the `TrainerOffer`/`TrainerInfo` types live in
 * `@/game/data/trainers` so the DIA layer can name a teacher too.
 */

const props = defineProps<{ open: boolean; trainer: TrainerInfo | null }>()
const emit = defineEmits<{ close: []; feedback: [text: string] }>()
const { t } = useI18n()

const lp = computed(() => playerStats.value.lp)

/** Offers to actually render. A master's `apprenticeOnly` secrets stay hidden
 *  until the player has committed to that master's apprenticeship. */
const visibleOffers = computed<TrainerOffer[]>(() => {
  const tr = props.trainer
  if (!tr) return []
  return tr.offers.filter((o) => !o.apprenticeOnly || isApprenticeOf(tr.id as MasterId))
})

const valueOf = (offer: TrainerOffer): number => {
  const s = playerStats.value
  if (offer.kind === 'circle') return s.magicCircle
  const what = offer.what
  if (what === 'strength') return s.strength
  if (what === 'dexterity') return s.dexterity
  if (what === 'manaMax') return s.manaMax
  return what ? s.skills[what as SkillId] : 0
}

const labelOf = (offer: TrainerOffer): string => {
  if (offer.kind === 'circle') return t('dream.talents.circle')
  if (offer.kind === 'recipe') {
    // Show the brewed OUTPUT the recipe makes (that is what the player recognises),
    // resolved recipe → output item → its i18n name.
    const outId = recipeDef(offer.recipeId ?? '')?.output.id
    const nameKey = outId ? itemDef(outId)?.nameKey : undefined
    return nameKey ? t(`dream.items.${nameKey}`) : (offer.recipeId ?? '')
  }
  const what = offer.what as string
  if (what === 'strength') return t('dream.inv.str')
  if (what === 'dexterity') return t('dream.inv.dex')
  if (what === 'manaMax') return t('dream.inv.maxMana')
  if (what === 'oneHand') return '1H %'
  if (what === 'twoHand') return '2H %'
  if (what === 'bow') return t('dream.inv.categories.ranged') + ' %'
  if (what === 'crossbow') return 'Xbow %'
  return t(`dream.talents.${what}`)
}

/** How far along an offer the player is. Attributes/skills are open-ended
 *  numbers ("42"), but a MULTI-TIER talent (`armorCraft` 1..3) or a circle is
 *  meaningless without its ceiling — a bare "1" reads as "learned" when it
 *  actually means "one of three". Show "1 / 3" for those. */
const progressOf = (offer: TrainerOffer): string => {
  // A recipe is a once-only purchase — no numeric progress; its known state is
  // conveyed by the disabled Learn button (avoids a bespoke i18n label here).
  if (offer.kind === 'recipe') return ''
  const v = valueOf(offer)
  const max = offer.kind === 'circle' ? offer.maxCircle ?? 3 : offer.kind === 'talent' ? offer.maxTier ?? 1 : 0
  return max > 1 ? `${v} / ${max}` : String(v)
}

/** Has the player already learned this recipe offer? (Reactive off the cookbook
 *  ref, so the button disables the instant it is bought — mirrors a maxed talent.) */
const recipeKnown = (offer: TrainerOffer): boolean => knowsRecipe(offer.recipeId ?? '')

/** Rune-mage recipe offers are circle-gated: locked until the pupil can cast
 *  the spell the recipe crafts (shown greyed with "Circle N required"). */
const circleLocked = (offer: TrainerOffer): boolean =>
  (offer.minCircle ?? 0) > playerStats.value.magicCircle

/** What the NEXT circle costs — the graduated CIRCLE_LP_COST table wins over
 *  any flat `cost` still present on an offer (kept only for data compat). */
const nextCirclePrice = (): number => circleCost(playerStats.value.magicCircle + 1)

const buy = (offer: TrainerOffer, amount: 1 | 5): void => {
  let res
  if (offer.kind === 'recipe') {
    if (circleLocked(offer)) return
    res = learnRecipeForLp(offer.recipeId ?? '', offer.cost ?? 5)
  } else if (offer.kind === 'circle') {
    res = learnCircle(nextCirclePrice(), offer.maxCircle ?? 3)
  } else if (offer.kind === 'talent') {
    res = learnTalent(offer.what as SkillId, offer.cost ?? 5, offer.maxTier ?? 1)
  } else {
    res = train(offer.what as TrainableAttribute | SkillId, amount, offer.cap ?? 100)
  }
  if (!res.ok) {
    emit('feedback', t(res.reason === 'noLp' ? 'dream.progress.noLp' : 'dream.progress.capReached'))
    return
  }
  // let a scene run a follow-up (Haynold's scroll-writing intro dialogue + quest)
  if (props.trainer) {
    gameEvents.emit('trainer:learned', {
      id: props.trainer.id,
      kind: offer.kind,
      what: offer.what,
      recipeId: offer.recipeId
    })
  }
}
</script>

<template lang="pug">
  Transition(name="tp-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open && trainer" class="z-[104] bg-black/50")
      div.tp-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-sm")
        div.flex.items-center.justify-between
          div.tp-title {{ trainer.name }}
          div.tp-text {{ t('dream.progress.lp') }}: {{ lp }}
        div.flex.items-center.gap-2(v-for="(offer, i) in visibleOffers" :key="i")
          span.tp-text.flex-1 {{ labelOf(offer) }}
            span.opacity-70(v-if="progressOf(offer)")  · {{ progressOf(offer) }}
          template(v-if="offer.kind === 'attribute' || offer.kind === 'skill'")
            button.tp-btn(
              :disabled="valueOf(offer) >= (offer.cap ?? 100) || lp < trainingCost(valueOf(offer), 1)"
              @click="buy(offer, 1)"
            ) +1 ({{ trainingCost(valueOf(offer), 1) }})
            button.tp-btn(
              :disabled="valueOf(offer) >= (offer.cap ?? 100) || lp < trainingCost(valueOf(offer), 5)"
              @click="buy(offer, 5)"
            ) +5 ({{ trainingCost(valueOf(offer), 5) }})
          template(v-else-if="offer.kind === 'recipe'")
            span.tp-text.tp-locked(v-if="circleLocked(offer)") {{ t('dream.progress.circleRequired', { n: offer.minCircle }) }}
            button.tp-btn(
              v-else
              :disabled="recipeKnown(offer) || lp < (offer.cost ?? 5)"
              @click="buy(offer, 1)"
            ) {{ t('dream.progress.learn') }} ({{ offer.cost ?? 5 }})
          template(v-else)
            button.tp-btn(
              :disabled="offer.kind === 'circle' ? valueOf(offer) >= (offer.maxCircle ?? 3) : valueOf(offer) >= (offer.maxTier ?? 1)"
              @click="buy(offer, 1)"
            ) {{ t('dream.progress.learn') }} ({{ offer.kind === 'circle' ? nextCirclePrice() : (offer.cost ?? 5) }})
        button.tp-btn.mt-1(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.tp-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.97), rgba(9, 8, 14, 0.98))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.tp-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.95rem
  text-shadow: 1px 1px 0 #000

.tp-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.tp-locked
  opacity: 0.45
  font-size: 0.7rem

.tp-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.7rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.25rem 0.55rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:active
    transform: scale(0.95)
  &:disabled
    opacity: 0.4
    cursor: not-allowed

.tp-fade-enter-active, .tp-fade-leave-active
  transition: opacity 0.2s ease
.tp-fade-enter-from, .tp-fade-leave-to
  opacity: 0
</style>
