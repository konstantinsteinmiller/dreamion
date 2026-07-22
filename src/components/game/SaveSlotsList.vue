<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { slotIds, SAVE_SLOT_COUNT, type SaveRecord, type SlotId } from '@/game/saves/saveDb'
import {
  listSaves, writeSave, loadSave, deleteSave, exportAllSaves, importSaves,
  getCurrentPos, getCurrentMeta
} from '@/game/saves/saveSystem'

/**
 * Gothic-2-style save-slot list, embedded by the ESC menu and the main menu.
 * `save` mode shows the 10 named slots (click → type a title → confirm);
 * `load` mode also lists the autosave, its backup and the quick save, plus
 * export/import for backup & transfer (a browser can't write into Documents
 * unprompted — a downloaded .json is the portable equivalent).
 */

const props = defineProps<{ mode: 'save' | 'load' }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { t } = useI18n()

const saves = ref<Map<string, SaveRecord>>(new Map())
const renamingId = ref<SlotId | null>(null)
const titleInput = ref('')
const confirmDeleteId = ref<SlotId | null>(null)
const busy = ref(false)
const importMsg = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const refresh = async (): Promise<void> => {
  saves.value = await listSaves()
}
onMounted(() => { void refresh() })

/** Row order (load mode): the 10 manual slots first, then quick save, then
 *  the autosave and its previous-generation backup at the bottom — the backup
 *  is the "jump back before that autosave" escape hatch, so it sits last. */
const rows = computed<SlotId[]>(() => {
  const slots = slotIds()
  if (props.mode === 'save') return slots
  const autos: SlotId[] = (['quick', 'auto', 'auto_bak'] as SlotId[]).filter((id) => saves.value.has(id))
  return [...slots.filter((id) => saves.value.has(id)), ...autos]
})

const slotLabel = (id: SlotId): string => {
  if (id === 'auto') return t('dream.save.auto')
  if (id === 'auto_bak') return t('dream.save.autoBak')
  if (id === 'quick') return t('dream.save.quick')
  return `${id.slice(4)}.`
}

const locationOf = (rec: SaveRecord): string =>
  rec.pos?.route === 'dungeon' ? t('dream.save.locFloor', { f: rec.pos.floor ?? 1 }) : t('dream.save.locDreamis')

const metaOf = (rec: SaveRecord): string => {
  const hh = String(rec.meta.hour).padStart(2, '0')
  const mm = String(rec.meta.minute).padStart(2, '0')
  return `${t('dream.save.day', { d: rec.meta.day + 1 })} ${hh}:${mm} · ${t('dream.save.level', { l: rec.meta.level })} · ${locationOf(rec)}`
}

const dateOf = (rec: SaveRecord): string => {
  const d = new Date(rec.savedAt)
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
}

/** Gothic-style suggested title: "«where» — Day N" for the current moment. */
const defaultTitle = (): string => {
  const pos = getCurrentPos()
  const where = pos?.route === 'dungeon' ? t('dream.save.locFloor', { f: pos.floor ?? 1 }) : t('dream.save.locDreamis')
  return `${where} — ${t('dream.save.day', { d: getCurrentMeta().day + 1 })}`
}
const suggestTitle = (id: SlotId): string => saves.value.get(id)?.title || defaultTitle()

const onRowClick = async (id: SlotId): Promise<void> => {
  if (busy.value) return
  confirmDeleteId.value = null
  if (props.mode === 'save') {
    renamingId.value = id
    titleInput.value = suggestTitle(id)
    return
  }
  // load mode — the page reboots onto the saved route on success
  if (!saves.value.has(id)) return
  busy.value = true
  const ok = await loadSave(id)
  if (!ok) { busy.value = false; await refresh() }
}

const confirmSave = async (): Promise<void> => {
  if (!renamingId.value || busy.value) return
  busy.value = true
  try {
    await writeSave(renamingId.value, titleInput.value.trim() || suggestTitle(renamingId.value))
    await refresh()
    renamingId.value = null
    emit('saved')
  } finally {
    busy.value = false
  }
}

const onDelete = async (id: SlotId): Promise<void> => {
  if (confirmDeleteId.value !== id) { confirmDeleteId.value = id; return }
  confirmDeleteId.value = null
  await deleteSave(id)
  await refresh()
}

// ── export / import ───────────────────────────────────────────────────────
const onExport = async (): Promise<void> => {
  const box = await exportAllSaves()
  const blob = new Blob([JSON.stringify(box)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dreamion-saves-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

const onImportFile = async (e: Event): Promise<void> => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const n = await importSaves(await file.text())
    importMsg.value = t('dream.save.imported', { n })
    await refresh()
  } catch {
    importMsg.value = t('dream.save.importFailed')
  }
  if (fileInput.value) fileInput.value.value = ''
}
</script>

<template lang="pug">
  div.flex.flex-col.gap-1
    div.sv-empty(v-if="mode === 'load' && rows.length === 0") {{ t('dream.save.noSaves') }}
    template(v-for="id in rows" :key="id")
      //- renaming row (save mode)
      div.sv-row.sv-row-edit(v-if="renamingId === id")
        span.sv-slotno {{ slotLabel(id) }}
        input.sv-input(
          v-model="titleInput"
          :placeholder="t('dream.save.namePlaceholder')"
          maxlength="40"
          autofocus
          @keydown.enter.prevent="confirmSave()"
          @keydown.escape.prevent="renamingId = null"
        )
        button.sv-mini(@click="confirmSave()") ✓
        button.sv-mini(@click="renamingId = null") ✕
      //- normal row
      button.sv-row(v-else :class="{ 'sv-row-empty': !saves.has(id) }" :disabled="busy" @click="onRowClick(id)")
        span.sv-slotno {{ slotLabel(id) }}
        span.sv-main
          span.sv-title {{ saves.get(id)?.title || (mode === 'save' ? t('dream.save.slotEmpty') : '') }}
          span.sv-meta(v-if="saves.has(id)") {{ metaOf(saves.get(id)) }}
        span.sv-date(v-if="saves.has(id)") {{ dateOf(saves.get(id)) }}
        span.sv-del(
          v-if="saves.has(id)"
          :class="{ 'sv-del-arm': confirmDeleteId === id }"
          :title="t('dream.save.deleteHint')"
          @click.stop="onDelete(id)"
        ) {{ confirmDeleteId === id ? t('dream.save.deleteConfirm') : '✕' }}
    div.flex.gap-2.mt-2(v-if="mode === 'load'")
      button.sv-tool(@click="onExport()") {{ t('dream.save.export') }}
      button.sv-tool(@click="fileInput?.click()") {{ t('dream.save.import') }}
      input.hidden(ref="fileInput" type="file" accept=".json,application/json" @change="onImportFile")
    div.sv-empty(v-if="importMsg") {{ importMsg }}
</template>

<style scoped lang="sass">
.sv-row
  display: flex
  align-items: center
  gap: 0.55rem
  width: 100%
  text-align: left
  font-family: 'Courier New', ui-monospace, monospace
  color: #e8e2d0
  background: rgba(50, 40, 24, 0.8)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.35rem
  padding: 0.4rem 0.6rem
  cursor: pointer
  &:hover
    background: rgba(80, 64, 36, 0.9)
    border-color: #e8b23a

.sv-row-empty
  opacity: 0.62

.sv-row-edit
  background: rgba(60, 50, 28, 0.95)
  border-color: #e8b23a
  cursor: default

.sv-slotno
  min-width: 1.6rem
  font-weight: 700
  color: #e8b23a
  font-size: 0.82rem

.sv-main
  flex: 1
  display: flex
  flex-direction: column
  min-width: 0

.sv-title
  font-weight: 700
  font-size: 0.86rem
  white-space: nowrap
  overflow: hidden
  text-overflow: ellipsis

.sv-meta
  font-size: 0.68rem
  color: #b8b2a0

.sv-date
  font-size: 0.66rem
  color: #8f8a7c
  white-space: nowrap

.sv-del
  font-weight: 700
  font-size: 0.74rem
  color: #ff9a90
  padding: 0.1rem 0.35rem
  border-radius: 0.25rem
  &:hover
    background: rgba(80, 30, 26, 0.9)

.sv-del-arm
  background: rgba(80, 30, 26, 0.9)
  border: 1px solid #ff6a5a

.sv-input
  flex: 1
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.86rem
  color: #0a0a10
  background: #e8e2d0
  border: 1px solid #e8b23a
  border-radius: 0.3rem
  padding: 0.25rem 0.45rem
  outline: none

.sv-mini
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  background: rgba(40, 34, 26, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.3rem
  padding: 0.2rem 0.5rem
  cursor: pointer
  &:hover
    border-color: #e8b23a

.sv-tool
  flex: 1
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.74rem
  color: #e8e2d0
  background: rgba(40, 34, 26, 0.8)
  border: 1px solid rgba(232, 178, 58, 0.35)
  border-radius: 0.3rem
  padding: 0.35rem 0.5rem
  cursor: pointer
  &:hover
    border-color: #e8b23a

.sv-empty
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.78rem
  color: #b8b2a0
  padding: 0.4rem 0.2rem
</style>
