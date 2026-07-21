import { ref } from 'vue'

/**
 * Guild dungeon-rescue state — the little hand-off between DungeonScene and
 * WorldScene for the "the guild hauls you out before the monsters eat you"
 * mechanic (explained by Guildmistress Aria at signup, see townDialogues.ts).
 *
 * When the player falls in the dungeon they are NOT killed: the guild rescues
 * them for a fee of 10% of their gold and teleports them to the guild hall in
 * front of the receptionist. This module carries the "a rescue just happened,
 * and it cost N coins" signal across the SPA route change (a module singleton
 * survives `router.push`, since no page reload happens):
 *   • DungeonScene.onPlayerDeath  → `setPendingRescue(goldLost)`
 *   • WorldScene.onMounted        → sees `pendingRescue()`, spawns the player at
 *                                    the receptionist desk and opens her dialogue
 *   • the receptionist's rescue info (townDialogues) → reads the amount for her
 *                                    comment, then `clearPendingRescue()`
 */

/** Coins docked on the last rescue; `null` = no rescue awaiting acknowledgement. */
const pending = ref<number | null>(null)

/** Record that a dungeon rescue just happened, costing `goldLost` coins. */
export const setPendingRescue = (goldLost: number): void => { pending.value = goldLost }

/** The coins the last rescue cost, or `null` if there is no pending rescue. */
export const pendingRescue = (): number | null => pending.value

/** Consume the pending rescue (the receptionist has said her piece). */
export const clearPendingRescue = (): void => { pending.value = null }
