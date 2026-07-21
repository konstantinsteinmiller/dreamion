<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { playerStats } from '@/game/stats'
import { effectiveStat, totalResist, equipBonuses } from '@/game/systems/equipment'
import { xpToNextLevel } from '@/game/systems/progression'

/** The character sheet — G2's B-screen reinterpreted: attributes with
 *  equipment bonuses, weapon masteries, talents, magic circle, protection. */

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

const s = computed(() => playerStats.value)
const bonus = computed(() => equipBonuses.value)
const resist = computed(() => totalResist.value)

const fmt = (base: number, plus: number): string => (plus > 0 ? `${base + plus} (+${plus})` : `${base}`)
</script>

<template lang="pug">
  Transition(name="cs-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[103] bg-black/50")
      div.cs-panel.flex.flex-col.gap-2.px-5.py-4(class="w-full max-w-sm")
        div.cs-title {{ t('dream.progress.sheet') }}
        div.grid.grid-cols-2.gap-x-4(class="gap-y-0.5")
          span.cs-text {{ t('dream.progress.level') }}
          span.cs-text.text-right {{ s.level }}
          span.cs-text {{ t('dream.progress.xp') }}
          span.cs-text.text-right {{ s.xp }} / {{ xpToNextLevel(s.level) }}
          span.cs-text {{ t('dream.progress.lp') }}
          span.cs-text.text-right.cs-gold {{ s.lp }}
        div.cs-rule
        div.grid.grid-cols-2.gap-x-4(class="gap-y-0.5")
          span.cs-text HP
          span.cs-text.text-right {{ s.hp }} / {{ effectiveStat('hpMax') }}
          span.cs-text Mana
          span.cs-text.text-right {{ s.mana }} / {{ effectiveStat('manaMax') }}
          span.cs-text {{ t('dream.inv.str') }}
          span.cs-text.text-right {{ fmt(s.strength, bonus.strength) }}
          span.cs-text {{ t('dream.inv.dex') }}
          span.cs-text.text-right {{ fmt(s.dexterity, bonus.dexterity) }}
        div.cs-rule
        div.grid.grid-cols-2.gap-x-4(class="gap-y-0.5")
          span.cs-text {{ t('dream.inv.resistBlunt') }}
          span.cs-text.text-right {{ resist.blunt }}
          span.cs-text {{ t('dream.inv.resistStrike') }}
          span.cs-text.text-right {{ resist.strike }}
          span.cs-text {{ t('dream.inv.resistPierce') }}
          span.cs-text.text-right {{ resist.pierce }}
          span.cs-text {{ t('dream.inv.resistMagic') }}
          span.cs-text.text-right {{ resist.magic }}
        div.cs-rule
        div.grid.grid-cols-2.gap-x-4(class="gap-y-0.5")
          span.cs-text 1H / 2H
          span.cs-text.text-right {{ s.skills.oneHand }}% / {{ s.skills.twoHand }}%
          span.cs-text {{ t('dream.inv.categories.ranged') }}
          span.cs-text.text-right {{ s.skills.bow }}% / {{ s.skills.crossbow }}%
          span.cs-text {{ t('dream.talents.circle') }}
          span.cs-text.text-right {{ s.magicCircle }}
          span.cs-text {{ t('dream.talents.sneak') }}
          span.cs-text.text-right {{ s.skills.sneak }}
          span.cs-text {{ t('dream.talents.acrobatics') }}
          span.cs-text.text-right {{ s.skills.acrobatics }}
          span.cs-text {{ t('dream.talents.pickpocket') }}
          span.cs-text.text-right {{ s.skills.pickpocket }}
          span.cs-text {{ t('dream.talents.lockpicking') }}
          span.cs-text.text-right {{ s.skills.lockpicking }}
          span.cs-text {{ t('dream.talents.teethCutting') }}
          span.cs-text.text-right {{ s.skills.teethCutting }}
          span.cs-text {{ t('dream.talents.clawCutting') }}
          span.cs-text.text-right {{ s.skills.clawCutting }}
          span.cs-text {{ t('dream.talents.furCutting') }}
          span.cs-text.text-right {{ s.skills.furCutting }}
          span.cs-text {{ t('dream.talents.wingCutting') }}
          span.cs-text.text-right {{ s.skills.wingCutting }}
          span.cs-text {{ t('dream.talents.hideSkinning') }}
          span.cs-text.text-right {{ s.skills.hideSkinning }}
          span.cs-text {{ t('dream.talents.hornCutting') }}
          span.cs-text.text-right {{ s.skills.hornCutting }}
          span.cs-text {{ t('dream.talents.hearthCutting') }}
          span.cs-text.text-right {{ s.skills.hearthCutting }}
          span.cs-text {{ t('dream.talents.poisonMilking') }}
          span.cs-text.text-right {{ s.skills.poisonMilking }}
        button.cs-btn.mt-2(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.cs-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.97), rgba(9, 8, 14, 0.98))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.cs-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000

.cs-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.cs-gold
  color: #e8b23a

.cs-rule
  height: 1px
  background: rgba(232, 178, 58, 0.3)

.cs-btn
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

.cs-fade-enter-active, .cs-fade-leave-active
  transition: opacity 0.2s ease
.cs-fade-enter-from, .cs-fade-leave-to
  opacity: 0
</style>
