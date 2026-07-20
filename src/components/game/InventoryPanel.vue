<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ITEM_CATEGORIES, type ItemCategory } from '@/game/defs/ItemDef'
import { itemDef, GOLD_ID } from '@/game/data/items'
import { inventory, goldCount, countOf, removeItem } from '@/game/systems/inventory'
import {
  equipItem,
  unequipItem,
  equippedSlotOf,
  effectiveStat,
  ensureUnequippedIfGone
} from '@/game/systems/equipment'
import { useItem } from '@/game/systems/useItem'
import { recipeDef } from '@/game/data/recipes'
import { playerStats } from '@/game/stats'
import {
  isSpellItem,
  isItemActiveSpell,
  activeSpellId,
  activeSpellItem,
  spellForItem,
  assignSpellItem,
  unassignSpellItem,
  slotOfItem,
  hotkeyOfItem,
  SPELL_SLOT_KEYS
} from '@/game/systems/spellbook'
import { spellDef, scrollManaCost } from '@/game/data/spells'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'

/**
 * The categorized inventory — Gothic 2's inventory reinterpreted: instead
 * of the original single scrolling ribbon (which even spawned the CatInv
 * community patch), items live under one TAB PER C_ITEM CATEGORY in the
 * original ITEM_KAT order, with G2's dark translucent panel + golden
 * selection frame + properties box at the bottom.
 */

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  close: []
  /** Scene spawns the world item in front of the player. */
  drop: [itemId: string]
  feedback: [text: string]
}>()

const { t } = useI18n()

const activeCategory = ref<ItemCategory>('melee')
const selectedId = ref<string | null>(null)

const entriesInCategory = computed(() =>
  inventory.value.filter((e) => itemDef(e.id)?.category === activeCategory.value)
)

const categoryCounts = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {}
  for (const e of inventory.value) {
    const cat = itemDef(e.id)?.category
    if (cat) counts[cat] = (counts[cat] ?? 0) + e.count
  }
  return counts
})

/** Tab glyphs — one representative item icon per category. */
const CATEGORY_ICONS: Record<ItemCategory, string> = {
  melee: 'sword-short',
  ranged: 'bow-short',
  ammo: 'arrow',
  armor: 'armor-leather',
  rune: 'rune-fire',
  magic: 'ring-str',
  potion: 'potion-hp',
  food: 'apple',
  docs: 'map',
  misc: 'key-rusty'
}

const iconSrc = (icon: string): string =>
  prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`)

const selectedDef = computed(() => (selectedId.value ? itemDef(selectedId.value) : undefined))
const selectedEquippedSlot = computed(() =>
  selectedId.value ? equippedSlotOf(selectedId.value) : null
)
const requirementMet = computed(() => {
  const def = selectedDef.value
  const ok = (c?: { attr: 'strength' | 'dexterity'; value: number }) => !c || effectiveStat(c.attr) >= c.value
  return ok(def?.cond) && ok(def?.cond2) // dex weapons carry a second (STR) gate
})

const bonusLines = computed(() => {
  const bonus = selectedDef.value?.equipBonus
  if (!bonus) return []
  const label: Record<string, string> = {
    strength: t('dream.inv.str'),
    dexterity: t('dream.inv.dex'),
    hpMax: t('dream.inv.maxHp'),
    manaMax: t('dream.inv.maxMana')
  }
  return Object.entries(bonus).map(([attr, n]) => `+${n} ${label[attr] ?? attr}`)
})

/** A weapon's damage-type label ("Strike"/"Blunt"/"Pierce") shown next to its
 *  raw damage number — see `DamageType` in `defs/ItemDef.ts`. */
const damageTypeLabel = computed(() => {
  const type = selectedDef.value?.damageType
  if (!type) return ''
  const label: Record<string, string> = {
    blunt: t('dream.inv.dmgBlunt'),
    strike: t('dream.inv.dmgStrike'),
    pierce: t('dream.inv.dmgPierce'),
    magic: t('dream.inv.dmgMagic')
  }
  return label[type] ?? type
})

/** Per-type protection lines for armor — replaces the old single flat
 *  `protection` number now that `resist` is a breakdown. */
const resistLines = computed(() => {
  const resist = selectedDef.value?.resist
  if (!resist) return []
  const label: Record<string, string> = {
    blunt: t('dream.inv.resistBlunt'),
    strike: t('dream.inv.resistStrike'),
    pierce: t('dream.inv.resistPierce'),
    magic: t('dream.inv.resistMagic')
  }
  return (Object.entries(resist) as Array<[string, number]>)
    .filter(([, n]) => n > 0)
    .map(([type, n]) => `${label[type] ?? type}: ${n}`)
})

// keep the selection valid as stock changes / tabs switch
watch([entriesInCategory, () => props.open], () => {
  const entries = entriesInCategory.value
  if (!entries.some((e) => e.id === selectedId.value)) {
    selectedId.value = entries[0]?.id ?? null
  }
}, { immediate: true })

const selectCategory = (cat: ItemCategory): void => {
  activeCategory.value = cat
  selectedId.value = entriesInCategory.value[0]?.id ?? null
}

// ── spell items (runes / scrolls) ────────────────────────────────────────────
const selectedIsSpell = computed(() => (selectedId.value ? isSpellItem(selectedId.value) : false))
const selectedSpellActive = computed(() => (selectedId.value ? isItemActiveSpell(selectedId.value) : false))
const selectedSpell = computed(() => {
  const sid = selectedId.value ? spellForItem(selectedId.value) : null
  return sid ? spellDef(sid) : undefined
})
/** Is the SELECTED item the spell's scroll (vs its rune)? */
const selectedIsScroll = computed(() => !!selectedSpell.value && selectedSpell.value.scrollItem === selectedId.value)
/** Mana this exact item would cost: scrolls burn a cheap sheet, runes full price. */
const selectedSpellMana = computed(() => {
  const s = selectedSpell.value
  return s ? (selectedIsScroll.value ? scrollManaCost(s) : s.manaCost) : 0
})
/** Display name for ANY item id: spell items (runes/scrolls) resolve from the
 *  SPELL (the per-scroll item i18n keys are incomplete), everything else from the
 *  item. Used by both the grid-icon alt text and the properties title. */
const itemName = (id: string): string => {
  const sid = spellForItem(id)
  const spell = sid ? spellDef(sid) : undefined
  return spell ? t(`dream.spells.${spell.nameKey}`) : t(`dream.items.${itemDef(id)?.nameKey ?? ''}`)
}
const selectedTitle = computed(() => (selectedId.value ? itemName(selectedId.value) : ''))

// ── actions ────────────────────────────────────────────────────────────────

/** Is the selected spell item currently bound to a hotbar key (4..0)? Separate
 *  from `selectedSpellActive` (whether it's the spell drawn in hand right now)
 *  — G2 keeps those two concerns apart: the inventory only ever binds/unbinds
 *  a key, never draws or sheathes. Only the number-key press does that. */
const selectedIsBound = computed(() => !!selectedId.value && slotOfItem(selectedId.value) >= 0)

const primaryAction = computed<'use' | 'open' | 'equip' | 'unequip' | null>(() => {
  const def = selectedDef.value
  if (!def) return null
  if (selectedIsSpell.value) return selectedIsBound.value ? 'unequip' : 'equip'
  if (def.use) return (def.use.kind === 'openMap' || def.use.kind === 'openBook') ? 'open' : 'use'
  if (def.equipKind) return selectedEquippedSlot.value ? 'unequip' : 'equip'
  return null
})

const doPrimary = (): void => {
  const id = selectedId.value
  const def = selectedDef.value
  if (!id || !def) return
  if (selectedIsSpell.value) {
    // G2: the inventory only binds/unbinds a rune or scroll to a hotbar key
    // (4..0). Drawing it into hand (readying) and sheathing it are done ONLY
    // by pressing that key in the field — see usePlayerCombat.ts's onKeyDown.
    if (selectedIsBound.value) {
      unassignSpellItem(id)
      // an item can't stay "drawn" once its key is gone — sheathe it too
      if (activeSpellItem.value === id) {
        activeSpellId.value = null
        activeSpellItem.value = null
      }
      return
    }
    const slot = assignSpellItem(id)
    if (slot < 0) { emit('feedback', t('dream.inv.hotbarFull')); return }
    emit('feedback', `[${SPELL_SLOT_KEYS[slot]}] ${t('dream.inv.equipped')}: ${selectedTitle.value}`)
    return
  }
  if (def.use) {
    const res = useItem(id)
    if (!res.ok) {
      // a re-read scroll is the one failure the player must be told about:
      // nothing happened AND the scroll is (correctly) still in the bag
      if (res.reason === 'alreadyKnown') emit('feedback', t('dream.craft.alreadyKnown'))
      return
    }
    const name = t(`dream.items.${def.nameKey}`)
    if (res.effect === 'openMap' || res.effect === 'openBook') {
      // the scene opens the reader/map overlay — no toast, and the panel closes
      emit('close')
    } else if (res.effect === 'learnRecipe') {
      const r = res.recipeId ? recipeDef(res.recipeId) : undefined
      emit('feedback', t('dream.craft.learnedRecipe', { recipe: r ? t(`dream.craft.${r.nameKey}`) : name }))
    } else {
      emit('feedback', res.effect === 'read' ? `${t('dream.inv.use')}: ${name}` : `${name} ✓`)
    }
    return
  }
  if (def.equipKind) {
    if (selectedEquippedSlot.value) {
      unequipItem(id)
      return
    }
    const res = equipItem(id)
    if (!res.ok && res.reason === 'requires' && def.cond) {
      const attrName = def.cond.attr === 'strength' ? t('dream.inv.str') : t('dream.inv.dex')
      emit('feedback', `${t('dream.inv.requires')}: ${attrName} ${def.cond.value}`)
    }
  }
}

/** Any item that is currently "active": equipped in a gear slot, a rune/scroll
 *  bound to a hotbar key (✓), or the ONE spell item actually drawn in hand
 *  right now (✦ — see the template below). */
const isActive = (itemId: string): boolean =>
  !!equippedSlotOf(itemId) || slotOfItem(itemId) >= 0 || isItemActiveSpell(itemId)

const doDrop = (): void => {
  const id = selectedId.value
  if (!id) return
  if (removeItem(id, 1)) {
    ensureUnequippedIfGone(id)
    emit('drop', id)
  }
}

// ── keyboard navigation ────────────────────────────────────────────────────
const GRID_COLS = 5
const onKey = (e: KeyboardEvent): void => {
  if (!props.open) return
  const entries = entriesInCategory.value
  const idx = entries.findIndex((en) => en.id === selectedId.value)
  const move = (delta: number): void => {
    const next = Math.max(0, Math.min(entries.length - 1, (idx < 0 ? 0 : idx) + delta))
    selectedId.value = entries[next]?.id ?? null
  }
  switch (e.code) {
    case 'Escape':
      emit('close')
      break
    case 'ArrowLeft': move(-1); break
    case 'ArrowRight': move(1); break
    case 'ArrowUp': move(-GRID_COLS); break
    case 'ArrowDown': move(GRID_COLS); break
    case 'KeyE':
    case 'Enter':
      doPrimary()
      break
    case 'KeyQ':
      doDrop()
      break
    default:
      return
  }
  e.preventDefault()
  e.stopPropagation()
}

onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template lang="pug">
  Transition(name="inv-fade")
    div.fixed.inset-0.flex.justify-end(v-if="open" class="z-[100] bg-black/40")
      //- click-away on the dimmed world half
      div.flex-1(@click="emit('close')")
      div.inv-panel.flex.flex-col.h-full(class="w-full sm:w-[26rem] max-w-full")
        //- header: title + gold
        div.flex.items-center.justify-between.px-3.pt-3.pb-2(
          :style="{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }"
        )
          div.inv-title {{ t('dream.inv.title') }}
          div.flex.items-center.gap-1
            img.inv-icon-sm(:src="iconSrc('gold')" alt="")
            span.inv-text {{ goldCount }}
          button.inv-btn(@click="emit('close')") ✕

        //- category tabs
        div.flex.flex-wrap.gap-1.px-3.pb-2
          button.inv-tab(
            v-for="cat in ITEM_CATEGORIES"
            :key="cat"
            :class="{ 'inv-tab-active': cat === activeCategory }"
            :title="t(`dream.inv.categories.${cat}`)"
            @click="selectCategory(cat)"
          )
            img.inv-icon-sm(:src="iconSrc(CATEGORY_ICONS[cat])" alt="")
            span.inv-tab-count(v-if="categoryCounts[cat]") {{ categoryCounts[cat] }}

        div.inv-text.px-3.pb-1.opacity-70(class="!text-[0.68rem] uppercase tracking-wider") {{ t(`dream.inv.categories.${activeCategory}`) }}

        //- item grid
        div.flex-1.overflow-y-auto.px-3
          div.inv-text.opacity-60.py-6.text-center(v-if="entriesInCategory.length === 0") {{ t('dream.inv.empty') }}
          div.grid.grid-cols-5.gap-1(v-else)
            button.inv-cell(
              v-for="entry in entriesInCategory"
              :key="entry.id"
              :class="{ 'inv-cell-selected': entry.id === selectedId, 'inv-cell-equipped': isActive(entry.id) }"
              @click="selectedId = entry.id"
              @dblclick="doPrimary()"
            )
              img.inv-icon(:src="iconSrc(itemDef(entry.id).icon)" :alt="itemName(entry.id)")
              span.inv-count(v-if="entry.count > 1") {{ entry.count }}
              //- spell-hotbar key binding (top-right): the number key (4..0) this
              //- rune/scroll is bound to for quick-switch casting
              span.inv-slot-key(v-if="hotkeyOfItem(entry.id)") {{ hotkeyOfItem(entry.id) }}
              //- clear "in use" ribbon (equipped weapon/armor OR readied spell)
              span.inv-equipped-tag(
                v-if="isActive(entry.id)"
                :class="{ 'inv-ready-tag': isItemActiveSpell(entry.id) }"
              ) {{ isItemActiveSpell(entry.id) ? '✦' : '✓' }}

        //- properties box (G2's bottom info panel)
        div.inv-props.mx-3.mb-2.px-3.py-2(v-if="selectedDef")
          div.inv-title(class="!text-sm") {{ selectedTitle }}
            span.inv-equipped-badge.ml-2(v-if="selectedEquippedSlot") {{ t('dream.inv.equipped') }}
            span.inv-equipped-badge.inv-ready-badge.ml-2(v-else-if="selectedSpellActive") {{ t('dream.inv.readied') }}
          //- SPELL stats (rune / scroll): damage, mana, and the circle gate.
          template(v-if="selectedSpell")
            div.inv-text(v-if="selectedSpell.damage") {{ t('dream.inv.damage') }}: {{ selectedSpell.damage }}
            div.inv-text {{ t('dream.inv.mana') }}: {{ selectedSpellMana }}
            div.inv-text(v-if="selectedIsScroll") {{ t('dream.inv.scrollCast') }}
            div.inv-text(v-else :class="playerStats.magicCircle >= selectedSpell.circle ? '' : 'inv-unmet'") {{ t('dream.inv.circle') }}: {{ selectedSpell.circle }}
            div.inv-text.opacity-80(v-if="hotkeyOfItem(selectedId)") {{ t('dream.inv.boundKey', { key: hotkeyOfItem(selectedId) }) }}
          div.inv-text(v-if="selectedDef.damage != null") {{ t('dream.inv.damage') }}: {{ selectedDef.damage }}{{ damageTypeLabel ? ` (${damageTypeLabel})` : '' }}
          div.inv-text(v-if="selectedDef.twoHanded") {{ t('dream.inv.twoHanded') }}
          div.inv-text(v-for="line in resistLines" :key="line") {{ line }}
          div.inv-text(v-for="line in bonusLines" :key="line") {{ line }}
          div.inv-text(
            v-if="selectedDef.cond"
            :class="effectiveStat(selectedDef.cond.attr) >= selectedDef.cond.value ? '' : 'inv-unmet'"
          ) {{ t('dream.inv.requires') }}: {{ selectedDef.cond.attr === 'strength' ? t('dream.inv.str') : t('dream.inv.dex') }} {{ selectedDef.cond.value }}
          div.inv-text(
            v-if="selectedDef.cond2"
            :class="effectiveStat(selectedDef.cond2.attr) >= selectedDef.cond2.value ? '' : 'inv-unmet'"
          ) {{ t('dream.inv.requires') }}: {{ selectedDef.cond2.attr === 'strength' ? t('dream.inv.str') : t('dream.inv.dex') }} {{ selectedDef.cond2.value }}
          div.inv-text.inv-bonus(v-if="selectedDef.critBonus") {{ t('dream.inv.crit') }}: +{{ selectedDef.critBonus }}%
          div.inv-text.inv-bonus(v-if="selectedDef.handlingBonus") {{ t('dream.inv.handling') }}: +{{ selectedDef.handlingBonus }}%
          div.inv-text.opacity-80 {{ t('dream.inv.value') }}: {{ selectedDef.value }}

        //- actions
        div.flex.gap-2.px-3.pb-3(
          :style="{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }"
        )
          button.inv-btn.flex-1(
            v-if="primaryAction"
            :disabled="primaryAction === 'equip' && !requirementMet"
            @click="doPrimary()"
          ) {{ t(`dream.inv.${primaryAction}`) }}
          button.inv-btn.flex-1(
            v-if="selectedId && selectedId !== GOLD_ID"
            @click="doDrop()"
          ) {{ t('dream.inv.drop') }}
</template>

<style scoped lang="sass">
.inv-panel
  background: linear-gradient(180deg, rgba(16, 14, 22, 0.96), rgba(8, 8, 14, 0.97))
  border-left: 2px solid rgba(232, 178, 58, 0.35)
  box-shadow: -8px 0 24px rgba(0, 0, 0, 0.6)

.inv-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000

.inv-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.inv-unmet
  color: #ff6a5a

.inv-bonus
  color: #6fd08a

.inv-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.8)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.35rem 0.7rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:active
    transform: scale(0.97)
  &:disabled
    opacity: 0.45
    cursor: not-allowed

.inv-tab
  position: relative
  display: flex
  align-items: center
  justify-content: center
  width: 2.15rem
  height: 2.15rem
  background: rgba(30, 26, 20, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.25)
  border-radius: 0.3rem
  cursor: pointer
  &:hover
    border-color: rgba(232, 178, 58, 0.6)

.inv-tab-active
  background: rgba(70, 56, 30, 0.95)
  border-color: #e8b23a

.inv-tab-count
  position: absolute
  bottom: -0.15rem
  right: -0.15rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.58rem
  color: #0a0a10
  background: #e8b23a
  border-radius: 0.5rem
  padding: 0 0.22rem
  line-height: 0.9rem

.inv-cell
  position: relative
  aspect-ratio: 1
  display: flex
  align-items: center
  justify-content: center
  background: rgba(255, 255, 255, 0.05)
  border: 1px solid rgba(255, 255, 255, 0.12)
  border-radius: 0.3rem
  cursor: pointer
  &:hover
    border-color: rgba(232, 178, 58, 0.5)

.inv-cell-selected
  border: 2px solid #e8b23a
  background: rgba(232, 178, 58, 0.12)

// equipped / readied item: glowing green frame + top ribbon so it reads at a
// glance without hunting for a tiny dot
.inv-cell-equipped
  border: 2px solid #7fd67f
  box-shadow: inset 0 0 10px rgba(127, 214, 127, 0.35), 0 0 6px rgba(127, 214, 127, 0.3)
  &.inv-cell-selected
    border-color: #e8b23a
    box-shadow: inset 0 0 10px rgba(127, 214, 127, 0.4)

.inv-equipped-tag
  position: absolute
  top: 0
  left: 0
  right: 0
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.5rem
  letter-spacing: 0.03em
  text-align: center
  color: #0a1a0a
  background: rgba(127, 214, 127, 0.92)
  border-radius: 0.25rem 0.25rem 0 0
  padding: 0.02rem 0
  pointer-events: none

.inv-equipped-badge
  display: inline-block
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.6rem
  color: #0a1a0a
  background: #7fd67f
  border-radius: 0.2rem
  padding: 0.05rem 0.35rem
  vertical-align: middle

.inv-ready-tag
  background: rgba(106, 200, 255, 0.92)

.inv-ready-badge
  background: #6ac8ff

//- spell-hotbar key binding, top-right corner of the icon (G2 rune hotbar)
.inv-slot-key
  position: absolute
  top: 0.08rem
  right: 0.12rem
  min-width: 0.85rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.6rem
  line-height: 1
  text-align: center
  color: #06121f
  background: rgba(106, 200, 255, 0.95)
  border-radius: 0.22rem
  padding: 0.1rem 0.15rem
  pointer-events: none
  z-index: 2

.inv-icon
  width: 70%
  height: 70%
  image-rendering: pixelated
  pointer-events: none

.inv-icon-sm
  width: 1.15rem
  height: 1.15rem
  image-rendering: pixelated
  pointer-events: none

.inv-count
  position: absolute
  bottom: 0.05rem
  right: 0.2rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.62rem
  color: #fff
  text-shadow: 1px 1px 0 #000

.inv-equipped
  position: absolute
  top: -0.05rem
  left: 0.15rem
  color: #e8b23a
  font-size: 0.7rem
  text-shadow: 1px 1px 0 #000

.inv-props
  background: rgba(255, 255, 255, 0.05)
  border: 1px solid rgba(232, 178, 58, 0.3)
  border-radius: 0.4rem

.inv-fade-enter-active, .inv-fade-leave-active
  transition: opacity 0.2s ease
.inv-fade-enter-from, .inv-fade-leave-to
  opacity: 0
</style>
