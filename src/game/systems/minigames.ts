import { ref, computed } from 'vue'

/**
 * Arcade mini-games — a small side-diversion layer, deliberately OUTSIDE the
 * core loop (no XP, no progression, no persistence): three quick puzzle games
 * played from an Arcade Machine prop. Gated behind the `MINIGAMES_ENABLED`
 * feature flag (VITE_MINIGAMES_ENABLED) so they ship only where switched on.
 *
 * This module is just the shared UI state + registry: the Arcade Machine's [E]
 * opens the picker (`openPicker`), the picker launches a game (`launchGame`),
 * and `MinigameHost.vue` renders the picker + the active game overlay. Each game
 * itself is a standalone Vue component (src/components/game/minigames/*.vue).
 */

/** Build-time feature flag. Off unless VITE_MINIGAMES_ENABLED === 'true'. */
export const minigamesEnabled = import.meta.env.VITE_MINIGAMES_ENABLED === 'true'

export type MinigameId = 'stones' | 'monster2048' | 'match3'

export interface MinigameDef {
  id: MinigameId
  /** i18n key for the display title. */
  titleKey: string
  /** i18n key for the one-line "how to play". */
  howtoKey: string
  /** An emoji glyph for the picker card (no texture dependency on the games). */
  glyph: string
}

/** The three games, in picker order. */
export const MINIGAMES: MinigameDef[] = [
  { id: 'stones', titleKey: 'dream.minigames.stones.title', howtoKey: 'dream.minigames.stones.howto', glyph: '🪨' },
  { id: 'monster2048', titleKey: 'dream.minigames.monster2048.title', howtoKey: 'dream.minigames.monster2048.howto', glyph: '👹' },
  { id: 'match3', titleKey: 'dream.minigames.match3.title', howtoKey: 'dream.minigames.match3.howto', glyph: '💎' }
]

/** True while the game-chooser overlay is up. */
export const pickerOpen = ref(false)
/** The game currently being played (or null). */
export const activeGame = ref<MinigameId | null>(null)

/** Any arcade overlay up — the scene reads this to pause + free the pointer. */
export const minigameActive = computed(() => pickerOpen.value || activeGame.value !== null)

/** Open the game chooser (no-op if the feature is off). */
export const openPicker = (): void => { if (minigamesEnabled) pickerOpen.value = true }
export const closePicker = (): void => { pickerOpen.value = false }
/** Launch a game from the chooser. */
export const launchGame = (id: MinigameId): void => { pickerOpen.value = false; activeGame.value = id }
/** Close the active game (back to the world; the picker does NOT reopen). */
export const closeGame = (): void => { activeGame.value = null }
/** Close everything (e.g. on scene teardown). */
export const closeAllMinigames = (): void => { pickerOpen.value = false; activeGame.value = null }
