<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { goldCount } from '@/game/systems/inventory'
import { effectiveStat } from '@/game/systems/equipment'
import { playerStats } from '@/game/stats'
import { spellForItem } from '@/game/systems/spellbook'
import { spellDef } from '@/game/data/spells'
import {
  tradeActive,
  tradeMerchantName,
  merchantOffer,
  playerOffer,
  buyCart,
  sellCart,
  buyValue,
  sellValue,
  tradeBalance,
  canConfirm,
  activeMerchantGold,
  merchantBroke,
  isSellable,
  sellUnitValue,
  addToBuy,
  removeFromBuy,
  addToSell,
  removeFromSell,
  confirmTrade,
  closeTrade
} from '@/game/systems/trade'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import useSounds from '@/use/useSound'

/**
 * Trade screen — Gothic 2's two-side barter reinterpreted: the merchant's
 * goods on the left, the player's on the right, and a running value balance
 * in the middle. Click a merchant item to buy it, a player item to sell it;
 * click a carted row to pull it back. The deal confirms only when the
 * player's gold covers the balance (the merchant may keep the difference).
 */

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
const valueOf = (id: string): number => itemDef(id)?.value ?? 0

const buyCartRows = computed(() => Object.entries(buyCart.value).map(([id, count]) => ({ id, count })))
const sellCartRows = computed(() => Object.entries(sellCart.value).map(([id, count]) => ({ id, count })))

const doConfirm = (): void => {
  if (confirmTrade()) {
    playSound('level-up', 0.05)
  }
}

// ─── item-detail selection ──────────────────────────────────────────────────
// The player couldn't see what they were buying/selling. A selection (driven by
// HOVER and by keyboard nav — ↑/↓ or W/S within a list, ←/→ or A/D between the
// merchant's and the player's columns) fills a detail field, the same way the
// inventory shows a selected item's stats.
type Side = 'buy' | 'sell'
const selSide = ref<Side>('buy')
const selIndex = ref(0)
const curList = computed(() => (selSide.value === 'buy' ? merchantOffer.value : playerOffer.value))
const selectedId = computed<string | null>(() => curList.value[selIndex.value]?.id ?? null)
const selDef = computed(() => (selectedId.value ? itemDef(selectedId.value) : undefined))
const selName = computed(() => (selectedId.value ? nameOf(selectedId.value) : ''))

// The detail card FLOATS (position: fixed) at the bottom-right of the selected
// row, so it never reflows the lists / carts / balance the way an inline block
// did (it was overlapping them). Anchored from the row's screen rect.
const DETAIL_W = 238
const detailPos = ref<{ x: number; y: number } | null>(null)
const placeDetail = (el: Element | null): void => {
  if (!el) { detailPos.value = null; return }
  const r = el.getBoundingClientRect()
  let x = r.right + 8
  if (x + DETAIL_W > window.innerWidth - 6) x = r.left - DETAIL_W - 8 // flip to the left near the right edge
  x = Math.max(6, Math.min(x, window.innerWidth - DETAIL_W - 6))
  const y = Math.max(6, Math.min(r.bottom + 4, window.innerHeight - 6)) // top clamps in the CSS via max-height
  detailPos.value = { x, y }
}
const hoverRow = (side: Side, i: number, ev?: MouseEvent): void => {
  selSide.value = side; selIndex.value = i
  if (ev) placeDetail(ev.currentTarget as Element)
}

/** Reset to the top of the merchant column each time the screen opens; clamp the
 *  index whenever a list shrinks (an item was carted out). */
watch(tradeActive, (open) => { if (open) { selSide.value = 'buy'; selIndex.value = 0 } })
watch(curList, (list) => { if (selIndex.value > list.length - 1) selIndex.value = Math.max(0, list.length - 1) })
// keyboard nav (arrows/WASD) moves the selection with no mouse event — re-anchor
// the floating card to the newly-selected row after the DOM updates
watch([selSide, selIndex, tradeActive], async () => {
  if (!tradeActive.value) { detailPos.value = null; return }
  await nextTick()
  placeDetail(document.querySelector(`[data-tr="${selSide.value}-${selIndex.value}"]`))
})

const reqMet = (c?: { attr: 'strength' | 'dexterity'; value: number }): boolean => !c || effectiveStat(c.attr) >= c.value

const damageTypeLabel = computed(() => {
  const type = selDef.value?.damageType
  const label: Record<string, string> = { blunt: t('dream.inv.dmgBlunt'), strike: t('dream.inv.dmgStrike'), pierce: t('dream.inv.dmgPierce'), magic: t('dream.inv.dmgMagic') }
  return type ? (label[type] ?? type) : ''
})
const resistLines = computed(() => {
  const resist = selDef.value?.resist
  if (!resist) return []
  const label: Record<string, string> = { blunt: t('dream.inv.resistBlunt'), strike: t('dream.inv.resistStrike'), pierce: t('dream.inv.resistPierce'), magic: t('dream.inv.resistMagic') }
  return (Object.entries(resist) as Array<[string, number]>).filter(([, n]) => n > 0).map(([type, n]) => `${label[type] ?? type}: ${n}`)
})
const bonusLines = computed(() => {
  const bonus = selDef.value?.equipBonus
  if (!bonus) return []
  const label: Record<string, string> = { strength: t('dream.inv.str'), dexterity: t('dream.inv.dex'), hpMax: t('dream.inv.maxHp'), manaMax: t('dream.inv.maxMana') }
  return Object.entries(bonus).map(([attr, n]) => `+${n} ${label[attr] ?? attr}`)
})
/** Consumable effect line (potions/food) — the "what it does" the player buys. */
const useLine = computed(() => {
  const u = selDef.value?.use
  if (!u) return ''
  if (u.kind === 'restoreHp') return `+${u.amount} HP`
  if (u.kind === 'restoreMana') return `+${u.amount} Mana`
  if (u.kind === 'nourish') return [u.hp && `+${u.hp} HP`, u.mana && `+${u.mana} Mana`, u.hpPct && `+${Math.round(u.hpPct * 100)}% HP`, u.manaPct && `+${Math.round(u.manaPct * 100)}% Mana`].filter(Boolean).join(', ')
  return ''
})
/** Spell stats when the item is a rune/scroll. */
const selSpell = computed(() => { const sid = selectedId.value ? spellForItem(selectedId.value) : null; return sid ? spellDef(sid) : undefined })
const selIsScroll = computed(() => !!selSpell.value && selSpell.value.scrollItem === selectedId.value)
/** What the player gets back for this item on the SELL side (1/5 rate, min 1). */
const sellPrice = computed(() => (selectedId.value ? sellUnitValue(selectedId.value) : 0))

const addSelected = (): void => {
  const id = selectedId.value
  if (!id) return
  if (selSide.value === 'buy') addToBuy(id, 1)
  else if (isSellable(id)) addToSell(id, 1)
}

const onKey = (e: KeyboardEvent): void => {
  if (!tradeActive.value) return
  const k = e.code
  if (k === 'ArrowUp' || k === 'KeyW') selIndex.value = Math.max(0, selIndex.value - 1)
  else if (k === 'ArrowDown' || k === 'KeyS') selIndex.value = Math.min(curList.value.length - 1, selIndex.value + 1)
  else if (k === 'ArrowLeft' || k === 'KeyA') { selSide.value = 'buy'; selIndex.value = Math.min(selIndex.value, merchantOffer.value.length - 1) }
  else if (k === 'ArrowRight' || k === 'KeyD') { selSide.value = 'sell'; selIndex.value = Math.min(selIndex.value, playerOffer.value.length - 1) }
  else if (k === 'Enter') addSelected()
  else if (k === 'Escape') closeTrade()
  else return
  e.preventDefault()
  e.stopPropagation()
}
onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template lang="pug">
  Transition(name="tr-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-3(v-if="tradeActive" class="z-[104] bg-black/55")
      div.tr-panel.flex.flex-col(class="w-full max-w-3xl max-h-[92vh]")
        //- header
        div.flex.items-center.justify-between.px-4.py-2
          div.flex.flex-col
            div.tr-title {{ tradeMerchantName }}
            //- the merchant's own purse — it can only buy up to this much
            div.tr-text.opacity-70(class="!text-[0.66rem]") {{ t('dream.trade.merchantGold') }}: {{ activeMerchantGold }}
          div.flex.items-center.gap-1
            img.tr-icon-sm(:src="iconSrc('gold')" alt="")
            span.tr-text {{ goldCount }}

        //- two columns
        div.grid.grid-cols-2.gap-2.px-3.flex-1.overflow-hidden
          //- merchant offer (buy) — hover or ↑/↓ (W/S) to inspect, click to buy
          div.flex.flex-col.min-h-0
            div.tr-col-title {{ t('dream.trade.merchantGoods') }}
            div.flex-1.overflow-y-auto.pr-1
              button.tr-row(
                v-for="(e, i) in merchantOffer"
                :key="e.id"
                :data-tr="'buy-' + i"
                :class="{ 'tr-sel': selSide === 'buy' && selIndex === i }"
                @mouseenter="hoverRow('buy', i, $event)"
                @click="addToBuy(e.id, $event.shiftKey ? e.count : 1)"
              )
                img.tr-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.tr-row-name {{ nameOf(e.id) }}
                  span.opacity-60(v-if="e.count > 1")  ×{{ e.count }}
                span.tr-row-val {{ valueOf(e.id) }}
          //- player offer (sell) — ←/→ (A/D) switches columns
          div.flex.flex-col.min-h-0
            div.tr-col-title {{ t('dream.trade.yourGoods') }}
            div.flex-1.overflow-y-auto.pr-1
              button.tr-row(
                v-for="(e, i) in playerOffer"
                :key="e.id"
                :data-tr="'sell-' + i"
                :class="{ 'tr-sel': selSide === 'sell' && selIndex === i, 'tr-unsellable': !isSellable(e.id) }"
                @mouseenter="hoverRow('sell', i, $event)"
                @click="addToSell(e.id, $event.shiftKey ? e.count : 1)"
              )
                img.tr-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.tr-row-name {{ nameOf(e.id) }}
                  span.opacity-60(v-if="e.count > 1")  ×{{ e.count }}
                span.tr-row-val {{ isSellable(e.id) ? sellUnitValue(e.id) : '—' }}

        //- item detail — a FLOATING card pinned to the bottom-right of the
        //- selected/hovered row (position: fixed → never reflows the lists/carts)
        div.tr-detail.px-3.py-2(v-if="selDef && detailPos" :style="{ left: detailPos.x + 'px', top: detailPos.y + 'px' }")
          div.tr-title(class="!text-sm") {{ selName }}
          //- SPELL stats (rune / scroll)
          template(v-if="selSpell")
            div.tr-text(v-if="selSpell.damage") {{ t('dream.inv.damage') }}: {{ selSpell.damage }}
            div.tr-text {{ t('dream.inv.mana') }}: {{ selSpell.manaCost }}
            div.tr-text(v-if="selIsScroll") {{ t('dream.inv.scrollCast') }}
            div.tr-text(v-else :class="playerStats.magicCircle >= selSpell.circle ? '' : 'tr-unmet'") {{ t('dream.inv.circle') }}: {{ selSpell.circle }}
          div.tr-text(v-if="selDef.damage != null") {{ t('dream.inv.damage') }}: {{ selDef.damage }}{{ damageTypeLabel ? ` (${damageTypeLabel})` : '' }}
          div.tr-text(v-if="selDef.twoHanded") {{ t('dream.inv.twoHanded') }}
          div.tr-text(v-for="line in resistLines" :key="line") {{ line }}
          div.tr-text(v-for="line in bonusLines" :key="line") {{ line }}
          div.tr-text.tr-bonus(v-if="useLine") {{ useLine }}
          div.tr-text(v-if="selDef.cond" :class="reqMet(selDef.cond) ? '' : 'tr-unmet'") {{ t('dream.inv.requires') }}: {{ selDef.cond.attr === 'strength' ? t('dream.inv.str') : t('dream.inv.dex') }} {{ selDef.cond.value }}
          div.tr-text(v-if="selDef.cond2" :class="reqMet(selDef.cond2) ? '' : 'tr-unmet'") {{ t('dream.inv.requires') }}: {{ selDef.cond2.attr === 'strength' ? t('dream.inv.str') : t('dream.inv.dex') }} {{ selDef.cond2.value }}
          div.tr-text.tr-bonus(v-if="selDef.critBonus") {{ t('dream.inv.crit') }}: +{{ selDef.critBonus }}%
          div.tr-text.tr-bonus(v-if="selDef.handlingBonus") {{ t('dream.inv.handling') }}: +{{ selDef.handlingBonus }}%
          div.tr-text.opacity-80 {{ t('dream.inv.value') }}: {{ selDef.value }}{{ selSide === 'sell' && selectedId && isSellable(selectedId) ? ` · ${t('dream.trade.sellsFor')}: ${sellPrice}` : '' }}

        //- carts (what's being exchanged)
        div.grid.grid-cols-2.gap-2.px-3.pt-1
          div
            div.tr-cart-title(v-if="buyCartRows.length") {{ t('dream.trade.buying') }} ({{ buyValue }})
            button.tr-cart-row(v-for="e in buyCartRows" :key="e.id" @click="removeFromBuy(e.id, $event.shiftKey ? e.count : 1)")
              span.tr-row-name ↩ {{ nameOf(e.id) }} ×{{ e.count }}
          div
            div.tr-cart-title(v-if="sellCartRows.length") {{ t('dream.trade.selling') }} ({{ sellValue }})
            button.tr-cart-row(v-for="e in sellCartRows" :key="e.id" @click="removeFromSell(e.id, $event.shiftKey ? e.count : 1)")
              span.tr-row-name ↩ {{ nameOf(e.id) }} ×{{ e.count }}

        //- balance + actions
        div.flex.items-center.justify-between.px-4.py-2.gap-2(
          :style="{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }"
        )
          div.tr-text(:class="(tradeBalance > goldCount || merchantBroke) ? 'tr-unmet' : ''")
            template(v-if="merchantBroke") {{ t('dream.trade.merchantBroke') }}
            template(v-else-if="tradeBalance > 0") {{ t('dream.trade.youPay') }}: {{ tradeBalance }}
            template(v-else-if="tradeBalance < 0") {{ t('dream.trade.youGet') }}: {{ -tradeBalance }}
            template(v-else) {{ t('dream.trade.evenTrade') }}
          div.flex.gap-2
            button.tr-btn(:disabled="!canConfirm || (buyCartRows.length === 0 && sellCartRows.length === 0)" @click="doConfirm") {{ t('dream.trade.confirm') }}
            button.tr-btn(@click="closeTrade") {{ t('close') }}
</template>

<style scoped lang="sass">
.tr-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.98), rgba(9, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 44px rgba(0, 0, 0, 0.75)

.tr-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000

.tr-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.82rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.tr-unmet
  color: #ff6a5a

.tr-col-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a
  opacity: 0.85
  text-transform: uppercase
  letter-spacing: 0.05em
  padding: 0.15rem 0.2rem

.tr-cart-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.68rem
  color: #9fd39a
  padding: 0.15rem 0.2rem

.tr-row
  display: flex
  align-items: center
  gap: 0.5rem
  width: 100%
  text-align: left
  padding: 0.2rem 0.35rem
  border-radius: 0.25rem
  cursor: pointer
  &:hover
    background: rgba(232, 178, 58, 0.12)
  &:disabled
    opacity: 0.4
    cursor: not-allowed

// keyboard/hover-selected row (drives the detail field)
.tr-sel
  background: rgba(232, 178, 58, 0.2)
  box-shadow: inset 0 0 0 1px rgba(232, 178, 58, 0.55)
// an unsellable item (value 0): dimmed, click does nothing, but still inspectable
.tr-unsellable
  opacity: 0.45

// the item-detail card — floats over everything (fixed to the viewport), pinned
// beside the hovered/selected row; never affects the trade window's layout
.tr-detail
  position: fixed
  z-index: 110
  width: 14.75rem
  max-height: 60vh
  overflow-y: auto
  pointer-events: none
  background: linear-gradient(180deg, rgba(24, 20, 14, 0.98), rgba(12, 10, 8, 0.99))
  border: 1px solid rgba(232, 178, 58, 0.5)
  border-radius: 0.4rem
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7)
  display: flex
  flex-direction: column
  gap: 0.08rem
.tr-bonus
  color: #6fd08a

.tr-cart-row
  display: flex
  width: 100%
  text-align: left
  padding: 0.1rem 0.35rem
  cursor: pointer
  &:hover
    background: rgba(255, 90, 90, 0.12)

.tr-row-name
  flex: 1
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.tr-row-val
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a

.tr-icon
  width: 1.4rem
  height: 1.4rem
  image-rendering: pixelated
  flex-shrink: 0

.tr-icon-sm
  width: 1.15rem
  height: 1.15rem
  image-rendering: pixelated

.tr-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.75rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.3rem 0.75rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:disabled
    opacity: 0.4
    cursor: not-allowed

.tr-fade-enter-active, .tr-fade-leave-active
  transition: opacity 0.2s ease
.tr-fade-enter-from, .tr-fade-leave-to
  opacity: 0
</style>
