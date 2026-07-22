<script setup lang="ts">
/**
 * DEV-ONLY item-spawner cheat modal (Ctrl+Shift+Alt+G, see useCheats).
 * Lists EVERY item in the registry with icon + name + id, searchable, and
 * puts the chosen quantity straight into the player's inventory.
 *
 * Debug tooling — exempt from the i18n rule for its own chrome (title,
 * buttons); item NAMES still come from the real locale keys so the list
 * shows exactly what the player would see.
 *
 * Escape/hotkey handling lives in useCheats' app-boot listener (it must be
 * registered before the scenes' handlers to own the keypress); this component
 * only renders the panel and performs the give.
 */
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ITEMS } from '@/game/data/items'
import { addItem } from '@/game/systems/inventory'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import { acquireAppPause } from '@/use/useGamePause'
import { showItemSpawner } from '@/use/useCheats'

const { t } = useI18n()
const search = ref('')
const qty = ref(1)
const flash = ref('')
const searchEl = ref<HTMLInputElement | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
let releasePause: (() => void) | null = null

// registry order = the item file's category grouping (melee, ranged, potions…)
const rows = computed(() => {
  const q = search.value.trim().toLowerCase()
  const all = Object.values(ITEMS).map((d) => ({
    id: d.id,
    icon: d.icon,
    name: t(`dream.items.${d.nameKey}`)
  }))
  if (!q) return all
  return all.filter((r) => r.id.toLowerCase().includes(q) || r.name.toLowerCase().includes(q))
})

const iconSrc = (icon: string): string =>
  prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`)

const give = (id: string, name: string): void => {
  const n = Math.max(1, Math.floor(qty.value) || 1)
  const ok = addItem(id, n)
  flash.value = ok ? `+${n} ${name}` : `could not add ${id}`
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => { flash.value = '' }, 1600)
}

const close = (): void => { showItemSpawner.value = false }

onMounted(() => {
  releasePause = acquireAppPause() // freeze the scene under the modal
  if (document.pointerLockElement) document.exitPointerLock()
  searchEl.value?.focus()
})
onUnmounted(() => {
  releasePause?.()
  releasePause = null
  if (flashTimer) clearTimeout(flashTimer)
})
</script>

<template lang="pug">
.spawner-overlay(@click="close")
  .spawner-panel(@click.stop)
    .spawner-head
      span.spawner-title Item Spawner
      span.spawner-badge CHEAT
      span.spawner-flash {{ flash }}
      button.spawner-x(@click="close") ✕
    .spawner-controls
      input.spawner-search(ref="searchEl" v-model="search" type="text" placeholder="search id or name…")
      .spawner-qty
        span.spawner-qty-label qty
        button.spawner-qty-btn(v-for="n in [1, 5, 25]" :key="n" :class="{ active: qty === n }" @click="qty = n") {{ n }}
        input.spawner-qty-input(v-model.number="qty" type="number" min="1")
    .spawner-list
      button.spawner-row(v-for="r in rows" :key="r.id" @click="give(r.id, r.name)" :title="`give ${qty}× ${r.id}`")
        img.spawner-icon(:src="iconSrc(r.icon)" :alt="r.name" draggable="false")
        span.spawner-name {{ r.name }}
        span.spawner-id {{ r.id }}
      .spawner-empty(v-if="rows.length === 0") no item matches "{{ search }}"
    .spawner-hint click an item to add it · Esc / Ctrl+Shift+Alt+G to close
</template>

<style scoped>
.spawner-overlay {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 3, 2, 0.66);
}
.spawner-panel {
  display: flex;
  flex-direction: column;
  width: min(560px, 92vw);
  max-height: 82vh;
  background: #1d1712;
  border: 2px solid #6b4c2c;
  border-radius: 8px;
  box-shadow: 0 1rem 2.4rem rgba(0, 0, 0, 0.8);
  color: #e8d8b4;
}
.spawner-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.8rem;
  border-bottom: 1px solid #4a3420;
}
.spawner-title {
  font-size: 1.05rem;
  letter-spacing: 0.04em;
}
.spawner-badge {
  font-size: 0.6rem;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  background: #7a2020;
  color: #ffd9d9;
  letter-spacing: 0.12em;
}
.spawner-flash {
  flex: 1;
  text-align: right;
  font-size: 0.8rem;
  color: #a8e6a0;
  padding-right: 0.4rem;
}
.spawner-x {
  background: none;
  border: 1px solid #4a3420;
  border-radius: 4px;
  color: #e8d8b4;
  padding: 0.05rem 0.45rem;
  cursor: pointer;
}
.spawner-x:hover { background: #3a2a18; }
.spawner-controls {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  padding: 0.55rem 0.8rem;
  border-bottom: 1px solid #4a3420;
}
.spawner-search {
  flex: 1;
  background: #120d09;
  border: 1px solid #4a3420;
  border-radius: 4px;
  color: #e8d8b4;
  padding: 0.3rem 0.5rem;
  user-select: text;
  -webkit-user-select: text;
}
.spawner-qty {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.spawner-qty-label {
  font-size: 0.7rem;
  opacity: 0.7;
  padding-right: 0.15rem;
}
.spawner-qty-btn {
  background: #2a2015;
  border: 1px solid #4a3420;
  border-radius: 4px;
  color: #e8d8b4;
  padding: 0.15rem 0.45rem;
  font-size: 0.75rem;
  cursor: pointer;
}
.spawner-qty-btn.active {
  background: #6b4c2c;
  color: #fff3da;
}
.spawner-qty-input {
  width: 3.4rem;
  background: #120d09;
  border: 1px solid #4a3420;
  border-radius: 4px;
  color: #e8d8b4;
  padding: 0.15rem 0.35rem;
  font-size: 0.8rem;
  user-select: text;
  -webkit-user-select: text;
}
.spawner-list {
  flex: 1;
  overflow-y: auto;
  padding: 0.35rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.spawner-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.22rem 0.5rem;
  background: none;
  border: none;
  border-radius: 4px;
  color: #e8d8b4;
  text-align: left;
  cursor: pointer;
}
.spawner-row:hover { background: #33261699; }
.spawner-icon {
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
  flex: none;
}
.spawner-name { flex: 1; font-size: 0.85rem; }
.spawner-id {
  font-size: 0.7rem;
  opacity: 0.55;
  font-family: var(--font-ui);
}
.spawner-empty {
  padding: 1rem;
  text-align: center;
  opacity: 0.6;
  font-size: 0.85rem;
}
.spawner-hint {
  padding: 0.4rem 0.8rem;
  font-size: 0.68rem;
  opacity: 0.55;
  border-top: 1px solid #4a3420;
}
</style>
