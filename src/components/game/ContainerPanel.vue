<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemDef } from '@/game/data/items'
import { mobsiStore, withdrawLoot, depositLoot, takeAllLoot } from '@/game/systems/mobsi'
import { inventory } from '@/game/systems/inventory'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import useSounds from '@/use/useSound'

/**
 * Container storage screen — a two-pane transfer (G2's chest ↔ inventory
 * exchange). LEFT is the chest, RIGHT is what the player carries; a row moves
 * items between them. Click = 1, Shift+click = 10, the ⏏/⤓ button = the whole
 * stack. GOLD is storable too (the ⤓ "store all" moves the whole purse): coins
 * stashed in a chest are safe from the death/robbery that strips what the player
 * CARRIES, but can't be spent until withdrawn. This is real personal storage: it
 * only relocates owned items, never conjures any (that is the LevelEditor's job).
 */
const props = defineProps<{ open: boolean; mobsiId: string | null; titleKey?: string; titleName?: string; lootOnly?: boolean }>()
const emit = defineEmits<{ close: []; taken: [text: string] }>()

const { t } = useI18n()
const { playSound } = useSounds()

const chest = computed(() => (props.mobsiId ? mobsiStore.value[props.mobsiId]?.loot ?? [] : []))
// the whole pack, GOLD included — coins can be stashed in a chest to protect
// them from a death/robbery (they just can't be spent while stored)
const bag = computed(() => inventory.value)

const iconSrc = (id: string): string => {
  const def = itemDef(id)
  return prependBaseUrl(`/images/dream/item-${def?.icon ?? 'gold'}${detailAssetSuffix.value}.png`)
}
const nameOf = (id: string): string => {
  const def = itemDef(id)
  return def ? t(`dream.items.${def.nameKey}`) : id
}

const withdraw = (id: string, n: number): void => {
  if (props.mobsiId && withdrawLoot(props.mobsiId, id, n)) playSound('coin-pickup', 0.03)
}
const deposit = (id: string, n: number): void => {
  if (props.mobsiId && depositLoot(props.mobsiId, id, n)) playSound('coin-pickup', 0.03)
}
const amount = (e: MouseEvent): number => (e.shiftKey ? 10 : 1)

const takeAll = (): void => {
  if (props.mobsiId && takeAllLoot(props.mobsiId) > 0) playSound('level-up', 0.05)
  // once nothing is left, close straight away so the player can [E] (open) → [E]
  // (take all) and be back in the game without reaching for the mouse
  if (chest.value.length === 0) emit('close')
}

const onKey = (e: KeyboardEvent): void => {
  if (!props.open) return
  if (e.code === 'Escape') emit('close')
  // [E] takes everything — the fast plunder path (repeat guarded so the very
  // keypress that OPENED the panel can't bleed through and auto-loot instantly)
  else if (e.code === 'KeyE' && !e.repeat && chest.value.length) takeAll()
  else return
  e.preventDefault()
  e.stopPropagation()
}
onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template lang="pug">
  Transition(name="ct-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/50" @click="emit('close')")
      div.ct-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-2xl" @click.stop)
        div.ct-title {{ t(titleKey || 'dream.mobsi.chest') }}{{ titleName ? ' ' + titleName : '' }}
        div.ct-cols(:class="{ 'ct-cols-single': lootOnly }")
          //- CHEST side (withdraw)
          div.ct-col
            div.ct-col-head {{ t(lootOnly ? 'dream.dungeon.plunder' : 'dream.mobsi.chest') }}
            div.ct-list
              div.ct-text.opacity-60.text-center.py-3(v-if="chest.length === 0") {{ t('dream.mobsi.empty') }}
              div.ct-row(v-for="e in chest" :key="e.id")
                img.ct-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.ct-text.flex-1 {{ nameOf(e.id) }}
                  span.opacity-70(v-if="e.count > 1")  ×{{ e.count }}
                button.ct-btn(@click="withdraw(e.id, amount($event))") {{ t('dream.mobsi.take') }}
                button.ct-btn.ct-mini(:title="t('dream.mobsi.takeAll')" @click="withdraw(e.id, e.count)") ⏏
          //- INVENTORY side (deposit) — hidden for loot-only containers (monster
          //- corpses: you plunder them, you can't stash your gear IN a corpse that
          //- will decay away when you leave the floor)
          div.ct-col(v-if="!lootOnly")
            div.ct-col-head {{ t('dream.mobsi.yourBag') }}
            div.ct-list
              div.ct-text.opacity-60.text-center.py-3(v-if="bag.length === 0") {{ t('dream.mobsi.empty') }}
              div.ct-row(v-for="e in bag" :key="e.id")
                img.ct-icon(:src="iconSrc(e.id)" :alt="nameOf(e.id)")
                span.ct-text.flex-1 {{ nameOf(e.id) }}
                  span.opacity-70(v-if="e.count > 1")  ×{{ e.count }}
                button.ct-btn(@click="deposit(e.id, amount($event))") {{ t('dream.mobsi.store') }}
                button.ct-btn.ct-mini(:title="t('dream.mobsi.storeAll')" @click="deposit(e.id, e.count)") ⤓
        div.flex.items-center.justify-between.gap-2.mt-1
          span.ct-hint(v-if="!lootOnly") {{ t('dream.mobsi.transferHint') }}
          span.ct-hint(v-else)
          div.flex.gap-2
            button.ct-btn(v-if="chest.length" @click="takeAll") [E] {{ t('dream.mobsi.takeAll') }}
            button.ct-btn(@click="emit('close')") {{ t('close') }}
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

.ct-cols
  display: grid
  grid-template-columns: 1fr 1fr
  gap: 0.8rem
.ct-cols-single
  grid-template-columns: 1fr

.ct-col
  display: flex
  flex-direction: column
  gap: 0.3rem
  min-width: 0

.ct-col-head
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #b89a5a
  text-transform: uppercase
  letter-spacing: 0.06em
  border-bottom: 1px solid rgba(232, 178, 58, 0.2)
  padding-bottom: 0.15rem

.ct-list
  display: flex
  flex-direction: column
  gap: 2px
  max-height: 46vh
  overflow-y: auto

.ct-row
  display: flex
  align-items: center
  gap: 0.4rem
  padding: 0.15rem 0.2rem
  border-radius: 0.25rem
  &:hover
    background: rgba(232, 178, 58, 0.08)

.ct-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000
  min-width: 0
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap

.ct-icon
  width: 1.5rem
  height: 1.5rem
  image-rendering: pixelated
  flex: none

.ct-hint
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.62rem
  color: rgba(232, 226, 208, 0.55)

.ct-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.7rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.15rem 0.5rem
  cursor: pointer
  flex: none
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:active
    transform: scale(0.95)

.ct-mini
  padding: 0.15rem 0.35rem

.ct-fade-enter-active, .ct-fade-leave-active
  transition: opacity 0.2s ease
.ct-fade-enter-from, .ct-fade-leave-to
  opacity: 0
</style>
