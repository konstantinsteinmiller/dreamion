<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MonsterKind } from '@/dream/dungeonWorld'
import type { DamageType } from '@/game/defs/ItemDef'
import { MONSTER, BOSS_KINDS, LUNGERS, HUMANOID_KINDS, SPECIAL_ATTACK, spriteFor, arenaReward } from '@/game/data/monsters'
import { MONSTER_TROPHIES } from '@/game/data/trophies'
import { itemDef } from '@/game/data/items'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'

/**
 * The ARENA BOARD (`/beastiary`) — the challenge menu behind the Arena
 * Postsign. Lists every monster kind with its full combat intel (level, hp,
 * damage, family, per-type resistances with derived weak/strong spots,
 * behavior pattern, special abilities, carcass loot + trophies, kill XP and
 * the arena purse), and lets the player send a chosen opponent into the pit.
 */

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; fight: [kind: MonsterKind] }>()
const { t } = useI18n()

const KINDS = (Object.keys(MONSTER) as MonsterKind[])
  .sort((a, b) => MONSTER[a].level - MONSTER[b].level || a.localeCompare(b))
const selected = ref<MonsterKind>(KINDS[0]!)

const DMG_TYPES: DamageType[] = ['blunt', 'strike', 'pierce', 'magic']
const def = computed(() => MONSTER[selected.value])
const nameOf = (k: MonsterKind): string => t(`dream.dungeon.${MONSTER[k].nameKey}`)
const dmgTypeName = (d: DamageType): string => t(`dream.beastiary.dmg${d.charAt(0).toUpperCase()}${d.slice(1)}`)

const thumbSrc = computed(() => {
  const s = spriteFor(selected.value)
  return prependBaseUrl(`/images/dream/${s.tex}${detailAssetSuffix.value}.png`)
})

/** The kind's soft spots / hard shell, read off its derived resist table. */
const weakVs = computed(() => {
  const r = def.value.resist
  const min = Math.min(...DMG_TYPES.map((d) => r[d]))
  return DMG_TYPES.filter((d) => r[d] === min).map(dmgTypeName).join(' · ')
})
const strongVs = computed(() => {
  const r = def.value.resist
  const min = Math.min(...DMG_TYPES.map((d) => r[d]))
  const max = Math.max(...DMG_TYPES.map((d) => r[d]))
  if (max === min) return ''
  return DMG_TYPES.filter((d) => r[d] === max).map(dmgTypeName).join(' · ')
})

/** Ability tags: the bespoke ranged/boss attacks + shared traits. */
const abilities = computed(() => {
  const k = selected.value
  const out: string[] = []
  const special = SPECIAL_ATTACK[k]
  if (special) out.push(t(`dream.beastiary.${special}`))
  else out.push(t('dream.beastiary.abilityMelee'))
  if (LUNGERS.has(k)) out.push(t('dream.beastiary.abilityLunge'))
  if (BOSS_KINDS.has(k)) out.push(t('dream.beastiary.abilityBoss'))
  return out
})

/** Behavior pattern — the fight-manager tactic driving it, described. */
const behavior = computed(() => {
  const tac = def.value.tactic
  return t(`dream.beastiary.tactic${tac.charAt(0).toUpperCase()}${tac.slice(1)}`)
})

/** Base carcass loot category + the talent-gated trophies it can yield. */
const lootLine = computed(() => {
  const k = selected.value
  const d = def.value
  if (d.species === 'human' || HUMANOID_KINDS.has(k)) return t('dream.beastiary.lootHumanoid')
  if (d.family === 'undead') return t('dream.beastiary.lootUndead')
  return t('dream.beastiary.lootBeast')
})
const trophies = computed(() =>
  (MONSTER_TROPHIES[selected.value] ?? []).map((d) => {
    const nameKey = itemDef(d.item)?.nameKey
    return `${d.count}× ${nameKey ? t(`dream.items.${nameKey}`) : d.item}`
  })
)

const reward = computed(() => arenaReward(selected.value))
const potionName = computed(() => {
  const nameKey = itemDef('itpo_potionHp')?.nameKey
  return nameKey ? t(`dream.items.${nameKey}`) : ''
})
</script>

<template lang="pug">
  Transition(name="ab-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-3(v-if="open" class="z-[104] bg-black/55")
      div.ab-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-2xl max-h-[88vh]")
        div.flex.items-center.justify-between
          div.ab-title ⚔ {{ t('dream.beastiary.boardTitle') }}
          button.ab-btn(@click="emit('close')") ✕
        div.flex.gap-3.min-h-0.flex-1
          //- opponent list (sorted by level)
          div.ab-list.flex.flex-col.overflow-y-auto(class="w-[38%]")
            button.ab-row(
              v-for="k in KINDS"
              :key="k"
              :class="{ 'ab-row-sel': k === selected }"
              @click="selected = k"
            )
              span.flex-1.text-left {{ nameOf(k) }}
              span.ab-lvl {{ MONSTER[k].level }}
          //- combat intel
          div.ab-detail.flex-1.overflow-y-auto.flex.flex-col.gap-2
            div.flex.items-center.gap-3
              img.ab-thumb(:src="thumbSrc" alt="")
              div
                div.ab-name {{ nameOf(selected) }}
                  span.ab-boss(v-if="BOSS_KINDS.has(selected)")  ★ {{ t('dream.beastiary.abilityBoss') }}
                div.ab-text.opacity-80 {{ t('dream.beastiary.level') }} {{ def.level }} · {{ t(`dream.beastiary.family${def.family.charAt(0).toUpperCase()}${def.family.slice(1)}`) }}
            div.ab-grid
              div.ab-text {{ t('dream.beastiary.hp') }}
              div.ab-text.ab-val {{ def.hp }}
              div.ab-text {{ t('dream.beastiary.damage') }}
              div.ab-text.ab-val {{ def.dmg }} ({{ dmgTypeName(def.dmgType) }})
              div.ab-text {{ t('dream.beastiary.xp') }}
              div.ab-text.ab-val {{ def.level * 10 }}
            div
              div.ab-label {{ t('dream.beastiary.resists') }}
              div.flex.flex-wrap.gap-1.mt-1
                span.ab-chip(v-for="d in DMG_TYPES" :key="d") {{ dmgTypeName(d) }} {{ def.resist[d] }}
              div.ab-text.mt-1(class="!text-[0.7rem]")
                span.text-green-300 ▼ {{ t('dream.beastiary.weakVs') }}: {{ weakVs }}
                span.text-red-300.ml-2(v-if="strongVs") ▲ {{ t('dream.beastiary.strongVs') }}: {{ strongVs }}
            div
              div.ab-label {{ t('dream.beastiary.behavior') }}
              div.ab-text {{ behavior }}
            div
              div.ab-label {{ t('dream.beastiary.abilities') }}
              div.flex.flex-wrap.gap-1.mt-1
                span.ab-chip.ab-chip-warn(v-for="a in abilities" :key="a") {{ a }}
            div
              div.ab-label {{ t('dream.beastiary.loot') }}
              div.ab-text {{ lootLine }}
              div.ab-text(v-if="trophies.length" class="!text-[0.7rem] opacity-85") 🏆 {{ t('dream.beastiary.trophies') }}: {{ trophies.join(' · ') }}
            div.ab-reward
              div.ab-label {{ t('dream.beastiary.reward') }}
              div.ab-text {{ reward.gold }} ⛃
                span(v-if="reward.potions")  + {{ reward.potions }}× {{ potionName }}
            button.ab-fight.mt-1(@click="emit('fight', selected)") ⚔ {{ t('dream.beastiary.fight') }}
</template>

<style scoped lang="sass">
.ab-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.97), rgba(9, 8, 14, 0.98))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.ab-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000

.ab-name
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 0.9rem
  text-shadow: 1px 1px 0 #000

.ab-boss
  color: #ff8a4a
  font-size: 0.7rem

.ab-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.ab-label
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.66rem
  letter-spacing: 0.08em
  text-transform: uppercase
  color: rgba(232, 178, 58, 0.8)

.ab-val
  color: #fff

.ab-grid
  display: grid
  grid-template-columns: auto 1fr
  gap: 0.1rem 0.8rem

.ab-list
  border-right: 1px solid rgba(232, 178, 58, 0.2)
  padding-right: 0.4rem

.ab-row
  display: flex
  align-items: center
  gap: 0.3rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8e2d0
  padding: 0.18rem 0.35rem
  border-radius: 0.25rem
  cursor: pointer
  background: transparent
  border: none
  text-shadow: 1px 1px 0 #000
  &:hover
    background: rgba(232, 178, 58, 0.12)

.ab-row-sel
  background: rgba(232, 178, 58, 0.22)
  color: #ffe8b0

.ab-lvl
  font-size: 0.62rem
  opacity: 0.7

.ab-thumb
  width: 4.2rem
  height: 4.2rem
  object-fit: contain
  image-rendering: pixelated
  background: rgba(255, 255, 255, 0.05)
  border: 1px solid rgba(232, 178, 58, 0.3)
  border-radius: 0.35rem

.ab-chip
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.64rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.35)
  border-radius: 0.3rem
  padding: 0.08rem 0.4rem

.ab-chip-warn
  border-color: rgba(255, 120, 60, 0.5)
  color: #ffcf9e

.ab-reward
  border-top: 1px solid rgba(232, 178, 58, 0.2)
  padding-top: 0.4rem

.ab-fight
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #1a1208
  background: linear-gradient(180deg, #e8b23a, #b8842a)
  border: 1px solid #ffe8b0
  border-radius: 0.4rem
  padding: 0.4rem 0.8rem
  cursor: pointer
  &:hover
    filter: brightness(1.1)
  &:active
    transform: scale(0.97)

.ab-fade-enter-active, .ab-fade-leave-active
  transition: opacity 0.2s ease
.ab-fade-enter-from, .ab-fade-leave-to
  opacity: 0
</style>
