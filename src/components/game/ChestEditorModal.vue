<script setup lang="ts">
/**
 * LevelEditor chest-fill tool (owner-only, opened with R on a focused chest —
 * mirrors the bookstand book picker). Lists EVERY item, categorized like the
 * inventory and searchable, with per-row quantity steppers so the designer sets
 * exactly what the chest holds. Contents = every row with count > 0. Emits the
 * working loot on every change; the editor persists it onto the placement
 * descriptor (→ Save to code).
 *
 * Owner/dev tooling, so its own chrome is plain English (like ItemSpawnerModal);
 * the item NAMES still come from the real locale keys.
 */
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { ITEMS } from '@/game/data/items'
import type { InvEntry } from '@/game/systems/inventory'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'

const props = defineProps<{ open: boolean; initial: InvEntry[] }>()
const emit = defineEmits<{ close: []; update: [loot: InvEntry[]] }>()

const { t } = useI18n()
const search = ref('')
const searchEl = ref<HTMLInputElement | null>(null)
// working counts: itemId → count. Seeded from the chest's current contents
// each time the modal opens.
const counts = ref<Record<string, number>>({})
watch(() => props.open, (o) => {
  if (o) {
    const m: Record<string, number> = {}
    for (const e of props.initial) m[e.id] = e.count
    counts.value = m
    search.value = ''
  }
}, { immediate: true })

const CAT_ORDER = ['melee', 'ranged', 'ammo', 'armor', 'potion', 'magic', 'rune', 'food', 'docs', 'misc']
const CAT_LABEL: Record<string, string> = {
  melee: 'Melee', ranged: 'Ranged', ammo: 'Ammunition', armor: 'Armour', potion: 'Potions',
  magic: 'Magic', rune: 'Runes & Scrolls', food: 'Food', docs: 'Documents', misc: 'Misc'
}

const groups = computed(() => {
  const q = search.value.trim().toLowerCase()
  const byCat = new Map<string, { id: string; icon: string; name: string }[]>()
  for (const d of Object.values(ITEMS)) {
    const name = t(`dream.items.${d.nameKey}`)
    if (q && !d.id.toLowerCase().includes(q) && !name.toLowerCase().includes(q)) continue
    const cat = (d as { category?: string }).category ?? 'misc'
    const row = { id: d.id, icon: d.icon, name }
    const arr = byCat.get(cat); if (arr) arr.push(row); else byCat.set(cat, [row])
  }
  return CAT_ORDER.filter((c) => byCat.has(c)).map((c) => ({ cat: c, label: CAT_LABEL[c] ?? c, items: byCat.get(c)! }))
})

const iconSrc = (icon: string): string =>
  prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`)

const emitLoot = (): void => {
  const loot: InvEntry[] = Object.entries(counts.value)
    .filter(([, n]) => n > 0)
    .map(([id, count]) => ({ id, count }))
  emit('update', loot)
}
const bump = (id: string, delta: number): void => {
  const next = Math.max(0, Math.min(9999, (counts.value[id] ?? 0) + delta))
  counts.value = { ...counts.value, [id]: next }
  emitLoot()
}
const clearAll = (): void => { counts.value = {}; emitLoot() }
const totalStacks = computed(() => Object.values(counts.value).filter((n) => n > 0).length)

// own Escape handler: the search input swallows the scene's key listener, so
// close here (capture phase) whether or not the field is focused
const onKey = (e: KeyboardEvent): void => {
  if (!props.open || e.code !== 'Escape') return
  e.preventDefault(); e.stopPropagation()
  emit('close')
}
onMounted(() => { window.addEventListener('keydown', onKey, { capture: true }); searchEl.value?.focus() })
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
</script>

<template lang="pug">
  div.ce-overlay(v-if="open" @click="emit('close')")
    div.ce-panel(@click.stop)
      div.ce-head
        span.ce-title Fill Chest
        span.ce-badge LEVEL EDITOR
        span.ce-count {{ totalStacks }} stack(s)
        button.ce-x(@click="emit('close')") ✕
      div.ce-controls
        input.ce-search(ref="searchEl" v-model="search" type="text" placeholder="search id or name…")
        button.ce-btn(@click="clearAll") Clear
      div.ce-list
        template(v-for="g in groups" :key="g.cat")
          div.ce-cat {{ g.label }}
          div.ce-row(v-for="r in g.items" :key="r.id" :class="{ 'ce-has': (counts[r.id] ?? 0) > 0 }")
            img.ce-icon(:src="iconSrc(r.icon)" :alt="r.name")
            span.ce-name {{ r.name }}
            span.ce-id {{ r.id }}
            div.ce-step
              button.ce-btn.ce-mini(@click="bump(r.id, -10)") −10
              button.ce-btn.ce-mini(@click="bump(r.id, -1)") −
              span.ce-qty {{ counts[r.id] ?? 0 }}
              button.ce-btn.ce-mini(@click="bump(r.id, 1)") +
              button.ce-btn.ce-mini(@click="bump(r.id, 10)") +10
      div.ce-hint Contents save to the placement · use "Save to code" to persist across browsers · Esc to close
</template>

<style scoped>
.ce-overlay {
  position: fixed;
  inset: 0;
  z-index: 141;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 3, 2, 0.66);
}
.ce-panel {
  display: flex;
  flex-direction: column;
  width: min(600px, 94vw);
  max-height: 84vh;
  background: #1d1712;
  border: 2px solid #6b4c2c;
  border-radius: 8px;
  box-shadow: 0 1rem 2.4rem rgba(0, 0, 0, 0.8);
  color: #e8d8b4;
}
.ce-head { display: flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0.8rem; border-bottom: 1px solid #4a3420; }
.ce-title { font-size: 1.05rem; letter-spacing: 0.04em; }
.ce-badge { font-size: 0.6rem; padding: 0.1rem 0.4rem; border-radius: 4px; background: #3a5a20; color: #d9ffcf; letter-spacing: 0.1em; }
.ce-count { flex: 1; text-align: right; font-size: 0.75rem; opacity: 0.7; padding-right: 0.3rem; }
.ce-x { background: none; border: 1px solid #4a3420; border-radius: 4px; color: #e8d8b4; padding: 0.05rem 0.45rem; cursor: pointer; }
.ce-x:hover { background: #3a2a18; }
.ce-controls { display: flex; gap: 0.6rem; padding: 0.55rem 0.8rem; border-bottom: 1px solid #4a3420; }
.ce-search { flex: 1; background: #120d09; border: 1px solid #4a3420; border-radius: 4px; color: #e8d8b4; padding: 0.3rem 0.5rem; user-select: text; -webkit-user-select: text; }
.ce-list { flex: 1; overflow-y: auto; padding: 0.35rem; }
.ce-cat { font-size: 0.66rem; text-transform: uppercase; letter-spacing: 0.08em; color: #b89a5a; padding: 0.5rem 0.4rem 0.2rem; }
.ce-row { display: flex; align-items: center; gap: 0.5rem; padding: 0.2rem 0.4rem; border-radius: 4px; }
.ce-row:hover { background: #33261699; }
.ce-has { background: #2a3a1c66; }
.ce-icon { width: 26px; height: 26px; image-rendering: pixelated; flex: none; }
.ce-name { flex: 1; font-size: 0.82rem; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ce-id { font-size: 0.66rem; opacity: 0.5; font-family: monospace; }
.ce-step { display: flex; align-items: center; gap: 0.2rem; flex: none; }
.ce-qty { min-width: 1.8rem; text-align: center; font-family: monospace; font-size: 0.82rem; }
.ce-btn { font-family: 'Courier New', ui-monospace, monospace; font-weight: 700; font-size: 0.72rem; color: #e8d8b4; background: rgba(60,48,28,0.85); border: 1px solid rgba(232,178,58,0.45); border-radius: 4px; padding: 0.15rem 0.5rem; cursor: pointer; }
.ce-btn:hover { background: rgba(90,72,40,0.9); }
.ce-mini { padding: 0.1rem 0.4rem; }
.ce-hint { padding: 0.4rem 0.8rem; font-size: 0.64rem; opacity: 0.55; border-top: 1px solid #4a3420; }
</style>
