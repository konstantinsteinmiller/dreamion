<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { editorCatalog, editorSelected, exportScenePlacementsToClipboard, persistScenePlacements } from '@/game/systems/levelEditor'
import type { ExportMode } from '@/game/systems/levelEditor'
import { thumbCache, ensureThumbnails } from '@/dream/thumbnails'
import { deName } from '@/dream/g2props/deNames'
import { PROP_CATEGORY_LABELS, PROP_CATEGORY_ORDER } from '@/dream/g2props/kit'
import type { PropCategory } from '@/dream/g2props/kit'

onMounted(() => ensureThumbnails())
const search = ref('')
const items = computed(() => {
  const q = search.value.trim().toLowerCase()
  const all = editorCatalog()
  // search matches the German name, the English name, or the id
  return q ? all.filter((p) => deName(p.id, p.name).toLowerCase().includes(q) || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) : all
})
const select = (id: string): void => { editorSelected.value = id }
const selectedName = computed(() => {
  const p = editorCatalog().find((x) => x.id === editorSelected.value)
  return p ? deName(p.id, p.name) : '—'
})

// ── group the (already search-filtered) palette by category, in the canonical
//    order, dropping empty sections. Uncategorised props fall back to 'decor'. ──
const searching = computed(() => search.value.trim().length > 0)
const groups = computed(() => {
  const all = items.value
  return PROP_CATEGORY_ORDER
    .map((cat) => ({ cat, label: PROP_CATEGORY_LABELS[cat], props: all.filter((p) => (p.category ?? 'decor') === cat) }))
    .filter((g) => g.props.length > 0)
})

// collapsible sections. While a search is active, every section is force-open so
// matches are never hidden inside a collapsed header.
const collapsed = ref<Set<PropCategory>>(new Set())
const isOpen = (cat: PropCategory): boolean => searching.value || !collapsed.value.has(cat)
const toggle = (cat: PropCategory): void => {
  const s = new Set(collapsed.value)
  if (s.has(cat)) s.delete(cat); else s.add(cat)
  collapsed.value = s
}

// ── EXPORT: print the live scene as worldFurnishings.ts source, so an in-game
//    edit can be committed and reach EVERY player instead of only this browser's
//    localStorage. DELTA = just what changed vs. the shipped defaults (what you
//    normally want); FULL = a whole WORLD_PLACEMENTS replacement.
//    This panel is a dev tool behind a code word, so its copy stays untranslated
//    like the rest of it. ──
const exportMsg = ref('')
let msgTimer: ReturnType<typeof setTimeout> | null = null
const runExport = async (mode: ExportMode): Promise<void> => {
  exportMsg.value = await exportScenePlacementsToClipboard(mode)
  if (msgTimer) clearTimeout(msgTimer)
  msgTimer = setTimeout(() => { exportMsg.value = '' }, 6000)
}

// SAVE TO CODE: write the edits straight into data/world-placements.json via the
// dev server (persists to the repo + reloads every browser), instead of the
// copy-and-paste export. Falls back to the clipboard on a non-dev build.
const runSave = async (): Promise<void> => {
  exportMsg.value = 'Saving to code…'
  exportMsg.value = await persistScenePlacements()
  if (msgTimer) clearTimeout(msgTimer)
  msgTimer = setTimeout(() => { exportMsg.value = '' }, 6000)
}
</script>

<template lang="pug">
.ed-panel.pointer-events-auto
  .ed-head
    span.ed-title ⚑ Level Editor
    span.ed-count {{ items.length }}
  input.ed-search(v-model="search" placeholder="Search objects…" @keydown.stop @pointerdown.stop)
  .ed-sel Selected: #[b {{ selectedName }}]
  .ed-hint
    | #[b Ctrl]+Click / #[b G] place · #[b Shift]+Click remove
    br
    | Aim an object: #[b F] pick up · #[b X] delete
    br
    | Holding: #[b G] drop · #[b X] delete · #[b wheel] / #[b Q] / #[b E] rotate
  .ed-export
    button.ed-export-btn.save(title="Write the edits into data/world-placements.json via the dev server — persists to the repo and reloads every browser" @click="runSave" @pointerdown.stop) 💾 Save to code
  .ed-export
    button.ed-export-btn(title="Copy what changed vs. the shipped defaults as worldFurnishings.ts source" @click="runExport('delta')" @pointerdown.stop) ⤓ Export changes
    button.ed-export-btn.alt(title="Copy the WHOLE scene as a WORLD_PLACEMENTS replacement" @click="runExport('all')" @pointerdown.stop) full
  .ed-export-msg(v-if="exportMsg") {{ exportMsg }}
  .ed-list
    template(v-for="g in groups" :key="g.cat")
      button.ed-cat(@click="toggle(g.cat)")
        span.ed-cat-caret {{ isOpen(g.cat) ? '▾' : '▸' }}
        span.ed-cat-label {{ g.label }}
        span.ed-cat-count {{ g.props.length }}
      template(v-if="isOpen(g.cat)")
        button.ed-item(v-for="p in g.props" :key="p.id" :class="{ sel: p.id === editorSelected }" @click="select(p.id)")
          img.ed-thumb(v-if="thumbCache[p.id]" :src="thumbCache[p.id]" alt="" draggable="false")
          span.ed-thumb.ed-thumb-ph(v-else)
          span.ed-item-name {{ deName(p.id, p.name) }}
          span.ed-item-kind(:class="p.kind") {{ p.kind }}
</template>

<style scoped lang="sass">
.ed-panel
  position: absolute
  top: calc(0.75rem + env(safe-area-inset-top,0px))
  left: calc(0.75rem + env(safe-area-inset-left,0px))
  width: 15rem
  max-height: 78vh
  display: flex
  flex-direction: column
  background: rgba(14, 16, 22, 0.92)
  border: 1px solid #3a4257
  border-radius: 6px
  padding: 0.5rem
  font-family: 'Courier New', ui-monospace, monospace
  color: #e8ecf2
  z-index: 50
.ed-head
  display: flex
  justify-content: space-between
  align-items: baseline
  margin-bottom: 0.35rem
.ed-title
  font-weight: 700
  font-size: 0.82rem
.ed-count
  font-size: 0.7rem
  color: #8fa0c0
.ed-search
  width: 100%
  background: #10131c
  border: 1px solid #3a4257
  border-radius: 4px
  color: #e8ecf2
  font-family: inherit
  font-size: 0.72rem
  padding: 0.28rem 0.4rem
  margin-bottom: 0.35rem
  outline: none
.ed-sel
  font-size: 0.72rem
  color: #cfe0ff
  margin-bottom: 0.15rem
.ed-hint
  font-size: 0.64rem
  color: #8fa0c0
  margin-bottom: 0.4rem
.ed-export
  display: flex
  gap: 0.25rem
  margin-bottom: 0.35rem
.ed-export-btn
  flex: 1 1 auto
  background: #223a2c
  border: 1px solid #3d6b4b
  border-radius: 3px
  color: #bfe8cd
  font-family: inherit
  font-size: 0.66rem
  font-weight: 700
  padding: 0.26rem 0.4rem
  cursor: pointer
  &:hover
    background: #2c4c39
  &.alt
    flex: 0 0 auto
    background: #2a3040
    border-color: #445068
    color: #a9b8d4
    font-weight: 400
    &:hover
      background: #343c50
  &.save
    background: #2f5a3a
    border-color: #52a06a
    color: #e2ffec
    &:hover
      background: #3a6e48
.ed-export-msg
  font-size: 0.62rem
  color: #9fe0b4
  margin-bottom: 0.35rem
  word-break: break-word
.ed-list
  overflow-y: auto
  display: flex
  flex-direction: column
  gap: 2px
.ed-cat
  position: sticky
  top: 0
  z-index: 1
  display: flex
  align-items: center
  gap: 0.35rem
  text-align: left
  background: #232a3a
  border: 1px solid #384258
  border-radius: 3px
  color: #cfe0ff
  font-family: inherit
  font-size: 0.66rem
  font-weight: 700
  letter-spacing: 0.02em
  text-transform: uppercase
  padding: 0.26rem 0.4rem
  margin-top: 2px
  cursor: pointer
  &:first-child
    margin-top: 0
  &:hover
    background: #2b3348
.ed-cat-caret
  flex: 0 0 auto
  width: 0.7rem
  color: #8fa0c0
.ed-cat-label
  flex: 1 1 auto
.ed-cat-count
  flex: 0 0 auto
  font-size: 0.6rem
  font-weight: 400
  color: #8fa0c0
.ed-item
  display: flex
  align-items: center
  text-align: left
  background: #191d28
  border: 1px solid transparent
  border-radius: 3px
  color: #d6dcea
  font-family: inherit
  font-size: 0.7rem
  padding: 0.22rem 0.4rem
  cursor: pointer
  &:hover
    background: #232838
  &.sel
    background: #2a3a5c
    border-color: #4a7fd4
.ed-thumb
  width: 1.9rem
  height: 1.9rem
  flex: 0 0 auto
  margin-right: 0.45rem
  border-radius: 3px
  background: #0d1017
  object-fit: contain
  // rendered 3D thumbnail — smooth-scale it (never nearest-minify)
  image-rendering: auto
.ed-thumb-ph
  display: inline-block
.ed-item-name
  flex: 1 1 auto
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
.ed-item-kind
  font-size: 0.56rem
  opacity: 0.7
  &.mob
    color: #e8b23a
  &.decor
    color: #7fae7f
</style>
