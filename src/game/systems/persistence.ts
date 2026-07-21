import { dreamionState, getState, setState, flushPersist } from '@/use/useEpicState'
import { reloadPlayerStats } from '../stats'
import { reloadInventory } from './inventory'
import { reloadEquipment } from './equipment'
import { reloadMobsi } from './mobsi'
import { reloadMining } from './mining'
import { reloadLumber } from './lumber'
import { reloadForage } from './forageState'
import { reloadDungeonKills } from './dungeonRespawn'
import { reloadCookbook } from './cookbook'
import { reloadCustomSpells } from './spellcraft'
import { reloadDialogueStore } from './dialogue'
import { reloadMerchants } from './trade'
import { reloadCrime } from './crime'
import { reloadQuests } from './quests'
import { reloadApprentice } from './apprentice'
import { reloadPickpocket } from './pickpocket'
import { reloadChapter } from './chapter'
import { reloadClock } from '../clock'

/**
 * Quick save / quick load — snapshots the whole `dreamion_state` blob into a
 * dedicated slot (F5) and restores it (F9), re-hydrating every gameplay
 * system. Distinct from the auto-persisted live state so a quick save is a
 * deliberate checkpoint the player can roll back to.
 */

const QUICKSAVE_KEY = 'dream_quicksave'

/** Re-read every persisted system from the (current) blob. */
export const reloadAllGameSystems = (): void => {
  reloadPlayerStats()
  reloadInventory()
  reloadEquipment()
  reloadMobsi()
  reloadMining()
  reloadLumber()
  reloadForage()
  reloadDungeonKills()
  reloadCookbook()
  // AFTER inventory + cookbook: re-registers dynamic custom-spell items/recipes
  // and re-reads the inventory so custom runes/scrolls survive the reload
  reloadCustomSpells()
  reloadDialogueStore()
  reloadMerchants()
  reloadCrime()
  reloadQuests()
  reloadApprentice()
  reloadPickpocket()
  reloadChapter()
  reloadClock()
}

/** Snapshot the live game state into the quick-save slot. */
export const quickSave = (): void => {
  const blob: Record<string, unknown> = { ...dreamionState.value }
  delete blob[QUICKSAVE_KEY] // never nest the snapshot inside itself
  setState(QUICKSAVE_KEY, blob)
  flushPersist()
}

export const hasQuickSave = (): boolean => getState<unknown>(QUICKSAVE_KEY, null) !== null

/** Restore the quick-save snapshot and re-hydrate all systems. */
export const quickLoad = (): boolean => {
  const snap = getState<Record<string, unknown> | null>(QUICKSAVE_KEY, null)
  if (!snap || typeof snap !== 'object') return false
  for (const [k, v] of Object.entries(snap)) {
    if (k === QUICKSAVE_KEY) continue
    setState(k, v)
  }
  flushPersist()
  reloadAllGameSystems()
  return true
}
