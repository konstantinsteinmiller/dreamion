<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { goldCount } from '@/game/systems/inventory'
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
          //- merchant offer (buy)
          div.flex.flex-col.min-h-0
            div.tr-col-title {{ t('dream.trade.merchantGoods') }}
            div.flex-1.overflow-y-auto.pr-1
              button.tr-row(v-for="e in merchantOffer" :key="e.id" @click="addToBuy(e.id, $event.shiftKey ? e.count : 1)")
                img.tr-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.tr-row-name {{ nameOf(e.id) }}
                  span.opacity-60(v-if="e.count > 1")  ×{{ e.count }}
                span.tr-row-val {{ valueOf(e.id) }}
          //- player offer (sell)
          div.flex.flex-col.min-h-0
            div.tr-col-title {{ t('dream.trade.yourGoods') }}
            div.flex-1.overflow-y-auto.pr-1
              button.tr-row(
                v-for="e in playerOffer"
                :key="e.id"
                :disabled="!isSellable(e.id)"
                @click="addToSell(e.id, $event.shiftKey ? e.count : 1)"
              )
                img.tr-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.tr-row-name {{ nameOf(e.id) }}
                  span.opacity-60(v-if="e.count > 1")  ×{{ e.count }}
                span.tr-row-val {{ isSellable(e.id) ? sellUnitValue(e.id) : '—' }}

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
