import { writeSave, loadSave, getSave, applySaveData } from '../saves/saveSystem'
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
import { reloadBooksRead } from './booksRead'
import { reloadDungeonProgress } from './dungeonProgress'
import { reloadGuild } from './guild'
import { reloadHousing } from './housing'
import { reloadNpcLooks } from './npcLooks'
import { reloadPois } from './poi'
import { reloadSpellSlots } from './spellbook'
import { reloadTownArms } from './townArms'
import { reloadTownDead } from './townDead'

/**
 * Quick save / quick load (F9 / F12) — thin wrappers over the slot-based
 * save system (see saves/saveSystem.ts). A quick save is the `quick` slot;
 * a quick load goes through the same full-reboot load path as the menu
 * loads, so position, floor and every system ref restore identically.
 */

/** Snapshot the live game into the quick slot. */
export const quickSave = async (title = 'Quick save'): Promise<void> => {
  await writeSave('quick', title)
}

export const hasQuickSave = async (): Promise<boolean> => (await getSave('quick')) !== null

/** Restore the quick save (full reboot). Resolves false if none exists. */
export const quickLoad = (): Promise<boolean> => loadSave('quick')

/** In-place quick-slot restore: swap the blob and rehydrate every system ref
 *  WITHOUT a page reboot. The gameplay path is `quickLoad` (reboot — it also
 *  restores position/floor); this exists for the unit tests that pin the
 *  reloadAllGameSystems registration contract, and mirrors what a cloud
 *  hydrate does to the live blob. */
export const restoreQuickInPlace = async (): Promise<boolean> => {
  const rec = await getSave('quick')
  if (!rec) return false
  applySaveData(rec.data)
  reloadAllGameSystems()
  return true
}

/** Re-read every persisted system from the (current) blob. Loading a save is
 *  a full page reboot and does not need this — it exists for in-place blob
 *  swaps (cloud hydrate) and as a safety net. Keep it COMPLETE: a missing
 *  reloader here means that system silently keeps stale pre-swap values. */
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
  reloadBooksRead()
  reloadDungeonProgress()
  reloadGuild()
  reloadHousing()
  reloadNpcLooks()
  reloadPois()
  reloadSpellSlots()
  reloadTownArms()
  reloadTownDead()
}
