import { dreamionState, getState, setState, removeState, flushPersist } from '@/use/useEpicState'
import { flushSaveNow } from '@/use/useSaveStatus'
import { G2_STATS_KEY, G2_CLOCK_KEY, G2_CHAPTER_KEY, DREAM_WORLD_STARTUP_KEY } from '@/keys'
import {
  saveDriver, slotIds, isValidRecord, SAVE_VERSION,
  type SaveRecord, type SlotId, type SavePos, type SaveMeta
} from './saveDb'

/**
 * The Gothic-2-style save system: 10 named slots + quick save + a rotating
 * autosave, each a settings-filtered snapshot of `dreamion_state` plus the
 * player's live position. See saveDb.ts for the storage story.
 *
 * LOADING IS ALWAYS A FULL REBOOT. Every game system holds module-level refs
 * initialized from the blob at import time, and the in-place rehydrate path
 * has historically missed systems (stale houses/guild/spellbar after a
 * quick-load). Instead of chasing that list forever, `loadSave` writes the
 * snapshot into `dreamion_state`, flushes, parks the target position in
 * sessionStorage and reloads the page onto the saved route — the scenes then
 * boot exactly like any other fresh start. One code path, no stale refs,
 * and the between-world loading cover doubles as Gothic's loading screen.
 */

// ── what a save file contains ─────────────────────────────────────────────
// Settings, keybinds and device/platform prefs share the `dreamion_state`
// blob with game progress but must survive a load untouched — loading an old
// save must not yank the player's language, volume or keybindings back in
// time. Blacklist (not whitelist) so NEW progress systems are saved by
// default; a forgotten settings key is a minor nuisance, a forgotten
// progress key silently corrupts every save.
const EXCLUDED_KEYS = new Set([
  'dream_detail_level', // graphics LOD
  'dream_keybinds',
  'epic_mobile_mute',
  // level-editor authored content is shipped world data, not playthrough state
  'dream_editor',
  'dream_editor_seed',
  'dream_editor_containers',
  // the legacy in-blob quicksave snapshot (migrated to a slot on boot)
  'dream_quicksave'
])
const EXCLUDED_PREFIXES = ['spinner_user_']

export const isSavedStateKey = (key: string): boolean =>
  !EXCLUDED_KEYS.has(key) && !EXCLUDED_PREFIXES.some((p) => key.startsWith(p))

/** Settings-filtered deep snapshot of the live state blob. JSON round-trip
 *  (not structuredClone) on purpose: state values can be Vue reactive proxies
 *  (not structured-cloneable), and JSON is exactly the fidelity the blob has
 *  in localStorage anyway — a save can never hold more than a reload would. */
export const collectSaveData = (): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(dreamionState.value)) {
    if (v !== undefined && isSavedStateKey(k)) out[k] = v
  }
  return JSON.parse(JSON.stringify(out)) as Record<string, unknown>
}

// ── live position capture (registered by the active scene) ────────────────
let posProvider: (() => SavePos | null) | null = null

/** Scenes register a provider on mount (null on unmount / for scenes that
 *  shouldn't anchor a save position, e.g. the beastiary). */
export const setScenePosProvider = (fn: (() => SavePos | null) | null): void => {
  posProvider = fn
}

const capturePos = (): SavePos | null => {
  try {
    return posProvider?.() ?? null
  } catch {
    return null
  }
}

/** Where the player currently is (for UI, e.g. suggested save titles). */
export const getCurrentPos = (): SavePos | null => capturePos()

/** Current clock/level meta (for UI display alongside the position). */
export const getCurrentMeta = (): SaveMeta => captureMeta()

const captureMeta = (): SaveMeta => {
  const stats = getState<{ level?: number }>(G2_STATS_KEY, {}) ?? {}
  const clock = getState<{ day?: number; hour?: number; minute?: number }>(G2_CLOCK_KEY, {}) ?? {}
  return {
    day: clock.day ?? 0,
    hour: clock.hour ?? 8,
    minute: clock.minute ?? 0,
    level: stats.level ?? 0,
    chapter: getState<number>(G2_CHAPTER_KEY, 1) ?? 1
  }
}

// ── writing ───────────────────────────────────────────────────────────────
export const buildRecord = (id: SlotId, title: string): SaveRecord => ({
  id,
  title,
  savedAt: Date.now(),
  version: SAVE_VERSION,
  meta: captureMeta(),
  pos: capturePos(),
  data: collectSaveData()
})

/** Persist the CURRENT live game into a slot. The snapshot is taken
 *  synchronously (consistent view); only the IDB write is async. */
export const writeSave = async (id: SlotId, title: string): Promise<SaveRecord> => {
  const rec = buildRecord(id, title)
  const db = saveDriver()
  if (id === 'auto') {
    // rotate the previous autosave into the backup slot FIRST, so at every
    // instant at least one intact autosave generation exists on disk
    const prev = await db.get('auto')
    if (prev) await db.put({ ...prev, id: 'auto_bak' })
  }
  await db.put(rec)
  return rec
}

/** Background autosave tick — deliberately quiet about failures (a blocked
 *  IDB write must never interrupt play; the next tick retries). */
export const performAutosave = async (title: string): Promise<boolean> => {
  try {
    await writeSave('auto', title)
    return true
  } catch (e) {
    console.warn('[save] autosave failed', e)
    return false
  }
}

// ── reading / loading ─────────────────────────────────────────────────────
export const getSave = (id: SlotId): Promise<SaveRecord | null> => saveDriver().get(id)
export const deleteSave = (id: SlotId): Promise<void> => saveDriver().remove(id)
export const listSaves = async (): Promise<Map<string, SaveRecord>> => {
  const map = new Map<string, SaveRecord>()
  for (const rec of await saveDriver().list()) map.set(rec.id, rec)
  return map
}

/** Continue resolution order (spec): autosave → quick save → slot 1..10. */
export const resolveContinueId = (existing: Map<string, SaveRecord>): SlotId | null => {
  if (existing.has('auto')) return 'auto'
  if (existing.has('quick')) return 'quick'
  for (const id of slotIds()) if (existing.has(id)) return id
  // a backup autosave alone still counts — better a slightly older world than none
  if (existing.has('auto_bak')) return 'auto_bak'
  return null
}

export const hasAnySave = async (): Promise<boolean> => (await saveDriver().list()).length > 0

/** Write a snapshot's fields into the live blob. Progress keys present in
 *  the CURRENT state but absent from the save are removed — without this,
 *  loading an older save would keep newer-game leftovers (houses bought
 *  after the save, etc.) glued onto the restored world. */
export const applySaveData = (data: Record<string, unknown>): void => {
  for (const key of Object.keys(dreamionState.value)) {
    if (isSavedStateKey(key) && !(key in data)) removeState(key)
  }
  for (const [k, v] of Object.entries(data)) {
    if (isSavedStateKey(k)) setState(k, v)
  }
  flushPersist()
}

const PENDING_SPAWN_KEY = 'dream_pending_spawn'

/** One-shot spawn override parked across the load reboot. */
export const consumePendingSpawn = (route: 'dreamis' | 'dungeon'): SavePos | null => {
  try {
    const raw = sessionStorage.getItem(PENDING_SPAWN_KEY)
    if (!raw) return null
    const pos = JSON.parse(raw) as SavePos
    if (pos?.route !== route) return null
    sessionStorage.removeItem(PENDING_SPAWN_KEY)
    return typeof pos.x === 'number' && typeof pos.z === 'number' && typeof pos.yaw === 'number' ? pos : null
  } catch {
    return null
  }
}

const hashForPos = (pos: SavePos | null): string => {
  if (!pos || pos.route === 'dreamis') return '#/dreamis'
  const ch = pos.ch ? `&ch=${encodeURIComponent(pos.ch)}` : ''
  return `#/dungeon?f=${pos.floor ?? 1}${ch}`
}

/** Load a save: apply the snapshot, then reboot onto the saved route. If the
 *  record is unreadable and it was the autosave, fall back to the backup. */
export const loadSave = async (id: SlotId): Promise<boolean> => {
  const db = saveDriver()
  let rec = await db.get(id)
  if (!rec && id === 'auto') rec = await db.get('auto_bak')
  if (!rec || !isValidRecord(rec)) return false
  applySaveData(rec.data)
  try {
    if (rec.pos) sessionStorage.setItem(PENDING_SPAWN_KEY, JSON.stringify(rec.pos))
    else sessionStorage.removeItem(PENDING_SPAWN_KEY)
    // a save-load reboot supersedes any parked portal-return / rescue flow
    sessionStorage.removeItem('dreamReturnFromDungeon')
  } catch { /* session storage unavailable — spawn falls back to defaults */ }
  await flushSaveNow() // localStorage + cloud mirror BEFORE the reboot
  window.location.hash = hashForPos(rec.pos)
  window.location.reload()
  return true
}

/** Wipe all progress (settings untouched) — the "Start Game" fresh slate. */
export const resetProgressState = (): void => {
  for (const key of Object.keys(dreamionState.value)) {
    if (isSavedStateKey(key)) removeState(key)
  }
  flushPersist()
}

// ── migration ─────────────────────────────────────────────────────────────
/** One-shot boot migration:
 *  1. the legacy in-blob `dream_quicksave` snapshot becomes the quick slot;
 *  2. an existing playthrough with NO slot saves (players from before this
 *     system) seeds an autosave so "Continue" works for them immediately. */
export const migrateSaves = async (autoTitle: string): Promise<void> => {
  try {
    const db = saveDriver()
    const legacy = getState<Record<string, unknown> | null>('dream_quicksave', null)
    if (legacy && typeof legacy === 'object') {
      if (!(await db.get('quick'))) {
        const data: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(legacy)) if (isSavedStateKey(k)) data[k] = v
        await db.put({ id: 'quick', title: 'Quick save', savedAt: Date.now(), version: SAVE_VERSION, meta: captureMeta(), pos: null, data: JSON.parse(JSON.stringify(data)) as Record<string, unknown> })
      }
      removeState('dream_quicksave')
      flushPersist()
    }
    const startup = getState<{ visits?: Record<string, number> }>(DREAM_WORLD_STARTUP_KEY, {}) ?? {}
    const hasProgress = Object.values(startup.visits ?? {}).some((n) => n > 0)
    if (hasProgress && (await db.list()).length === 0) {
      await db.put({ ...buildRecord('auto', autoTitle), pos: null })
    }
  } catch (e) {
    console.warn('[save] migration failed', e)
  }
}

// DEV QA handle — the same module instance the scenes registered their
// position provider on (a page-context `import('/src/…')` can get a second,
// stale instance under Vite HMR, so headless smoke tests must use this).
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__saves = {
    writeSave, loadSave, listSaves, deleteSave, getCurrentPos, getCurrentMeta, resolveContinueId
  }
}

// ── export / import (backup & transfer) ───────────────────────────────────
// Browsers can't write into Documents/AppData unprompted; the practical
// equivalent is a downloaded .json the player can archive or move between
// machines/browsers, and an import picker on the other side.
export interface SaveExport {
  format: 'dreamion-saves'
  version: number
  exportedAt: number
  saves: SaveRecord[]
}

export const exportAllSaves = async (): Promise<SaveExport> => ({
  format: 'dreamion-saves',
  version: SAVE_VERSION,
  exportedAt: Date.now(),
  saves: await saveDriver().list()
})

/** Import records from an export blob. Returns how many were accepted.
 *  Existing slots are only overwritten by a NEWER record of the same id. */
export const importSaves = async (raw: unknown): Promise<number> => {
  const parsed = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw
  const box = parsed as Partial<SaveExport>
  if (!box || box.format !== 'dreamion-saves' || !Array.isArray(box.saves)) throw new Error('not a dreamion save export')
  const db = saveDriver()
  let accepted = 0
  for (const rec of box.saves) {
    if (!isValidRecord(rec)) continue
    const existing = await db.get(rec.id)
    if (existing && existing.savedAt >= rec.savedAt) continue
    await db.put(rec)
    accepted++
  }
  return accepted
}
