<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { goldCount } from '@/game/systems/inventory'
import {
  FURNITURE, housePrice, sellRefund, isOwned, buyHouse, sellHouse, buyFurniture,
  ownedFurniture, availableFurniture, housingVersion
} from '@/game/systems/housing'
import { HOUSES } from '@/game/systems/housing'

/**
 * Reading a house's FOR-SALE sign opens this panel. An unowned house shows a
 * BUY button (deduct its price); an owned house shows a SELL button (refund 60%)
 * plus the FURNITURE SHOP — buy decor with gold to stock the house-furniture
 * inventory the HousingEditor then places inside.
 */
const props = defineProps<{ open: boolean; houseId: string; propId: string }>()
const emit = defineEmits<{ close: []; changed: [msg: string] }>()
const { t } = useI18n()

const owned = computed(() => (housingVersion.value, isOwned(props.houseId)))
const price = computed(() => housePrice(props.propId))
const refund = computed(() => sellRefund(props.propId))
const houseName = computed(() => {
  const def = HOUSES.find((h) => h.propId === props.propId)
  return def ? t(`dream.housing.houses.${def.nameKey}`) : ''
})

const doBuy = (): void => {
  const res = buyHouse(props.houseId, props.propId)
  if (res.ok) emit('changed', t('dream.housing.bought', { name: houseName.value }))
  else emit('changed', t(res.reason === 'gold' ? 'dream.housing.poor' : 'dream.housing.alreadyOwned'))
}
const doSell = (): void => {
  const res = sellHouse(props.houseId)
  if (res.ok) { emit('changed', t('dream.housing.sold', { n: res.refund })); emit('close') }
}
const doBuyFurniture = (fpropId: string): void => {
  const res = buyFurniture(props.houseId, fpropId)
  if (res.ok) emit('changed', t('dream.housing.furnitureBought', { name: t(`dream.housing.furniture.${furnKey(fpropId)}`) }))
  else emit('changed', t('dream.housing.poor'))
}
const furnKey = (fpropId: string): string => FURNITURE.find((f) => f.propId === fpropId)?.nameKey ?? fpropId
const ownedCount = (fpropId: string): number => (housingVersion.value, ownedFurniture(props.houseId, fpropId))
const availCount = (fpropId: string): number => (housingVersion.value, availableFurniture(props.houseId, fpropId))
</script>

<template lang="pug">
  Transition(name="house-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4.pointer-events-auto(v-if="open" class="z-[104] bg-black/60" @click.self="emit('close')")
      div.house-panel.flex.flex-col.gap-3.px-5.py-4(class="w-full max-w-md")
        div.house-title 🏠 {{ houseName }}
        div.house-gold {{ t('dream.housing.gold', { n: goldCount }) }}
        //- UNOWNED → buy
        template(v-if="!owned")
          div.house-text {{ t('dream.housing.forSaleBlurb') }}
          button.house-btn.house-gold-btn(:disabled="goldCount < price" @click="doBuy") {{ t('dream.housing.buy', { n: price }) }}
        //- OWNED → sell + furniture shop
        template(v-else)
          div.house-text {{ t('dream.housing.ownedBlurb') }}
          button.house-btn.house-sell-btn(@click="doSell") {{ t('dream.housing.sell', { n: refund }) }}
          div.house-shop-title {{ t('dream.housing.shopTitle') }}
          div.house-shop
            div.house-shop-row(v-for="f in FURNITURE" :key="f.propId")
              span.house-shop-name {{ t(`dream.housing.furniture.${f.nameKey}`) }}
              span.house-shop-own(v-if="ownedCount(f.propId) > 0") ×{{ availCount(f.propId) }}/{{ ownedCount(f.propId) }}
              button.house-shop-buy(:disabled="goldCount < f.price" @click="doBuyFurniture(f.propId)") {{ f.price }} ⛃
          div.house-hint {{ t('dream.housing.editorHint') }}
        button.house-btn.house-ghost(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.house-panel
  background: linear-gradient(180deg, rgba(24, 19, 14, 0.99), rgba(12, 9, 7, 0.99))
  border: 2px solid rgba(202, 162, 58, 0.5)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.75)
  font-family: 'Courier New', ui-monospace, monospace
  max-height: 86vh
*
  font-family: 'Courier New', ui-monospace, monospace
.house-title
  font-weight: 700
  color: #e8b23a
  font-size: 1.05rem
  text-shadow: 1px 1px 0 #000
.house-gold
  font-size: 0.8rem
  color: #caa23a
.house-text
  font-size: 0.8rem
  color: #e8e2d0
  line-height: 1.4
.house-btn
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
.house-gold-btn
  background: rgba(120, 92, 30, 0.9)
  border-color: #f6d879
.house-sell-btn
  background: rgba(90, 40, 30, 0.85)
  border-color: rgba(216, 120, 90, 0.6)
  &:hover
    background: rgba(120, 52, 38, 0.9)
.house-shop-title
  font-size: 0.82rem
  font-weight: 700
  color: #e8b23a
  margin-top: 0.2rem
  border-top: 1px solid rgba(202, 162, 58, 0.25)
  padding-top: 0.4rem
.house-shop
  display: flex
  flex-direction: column
  gap: 0.25rem
  overflow-y: auto
  max-height: 40vh
.house-shop-row
  display: flex
  align-items: center
  gap: 0.5rem
  background: rgba(20, 16, 12, 0.6)
  border-radius: 0.3rem
  padding: 0.28rem 0.45rem
.house-shop-name
  flex: 1 1 auto
  font-size: 0.76rem
  color: #e8e2d0
.house-shop-own
  font-size: 0.72rem
  color: #9fd6a8
.house-shop-buy
  flex: 0 0 auto
  font-size: 0.72rem
  font-weight: 700
  color: #f3e4c0
  background: rgba(90, 72, 40, 0.9)
  border: 1px solid rgba(202, 162, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.22rem 0.5rem
  cursor: pointer
  &:hover:not(:disabled)
    background: rgba(120, 96, 52, 0.95)
  &:disabled
    opacity: 0.4
    cursor: not-allowed
.house-hint
  font-size: 0.68rem
  color: #8fa0a0
  line-height: 1.3
.house-ghost
  background: transparent
  border-color: rgba(255,255,255,0.18)
.house-fade-enter-active, .house-fade-leave-active
  transition: opacity 0.2s ease
.house-fade-enter-from, .house-fade-leave-to
  opacity: 0
</style>
