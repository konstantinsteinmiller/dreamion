import { computed, ref, watch } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_DETAIL_KEY } from '@/keys'
import { setTextureDetailLevel, detailSuffixOf, type DetailLevel } from '@/dream/textures'

/**
 * Player-facing asset detail setting (low / medium / high).
 *
 * Every generated asset ships at three resolutions; this composable is the
 * single source of truth for which variant loads:
 *   • 3D textures/sprites — pushed into `textures.ts`, which live-swaps
 *     the images of already-loaded textures (no scene rebuild),
 *   • DOM `<img>` icons — via the reactive `detailAssetSuffix`.
 *
 * Persisted in `dreamion_state` (`dream_detail_level`). Currently exposed
 * on the gauntlet debug panel; the game settings menu picks this up later.
 */

const VALID: ReadonlyArray<DetailLevel> = ['low', 'medium', 'high']

const load = (): DetailLevel => {
  // default to HIGH so the game looks crisp out of the box; players can drop it
  // for performance from the settings menu (low/medium load smaller texture LODs)
  const raw = getState<string>(DREAM_DETAIL_KEY, 'high')
  return VALID.includes(raw as DetailLevel) ? (raw as DetailLevel) : 'high'
}

export const detailLevel = ref<DetailLevel>(load())

// seed the texture layer BEFORE any world builds (module-eval time)
setTextureDetailLevel(detailLevel.value)

watch(detailLevel, (level) => {
  setTextureDetailLevel(level)
  setState(DREAM_DETAIL_KEY, level)
})

/** Suffix for DOM asset URLs ('' | '.2x' | '.4x') — reactive. */
export const detailAssetSuffix = computed(() => detailSuffixOf(detailLevel.value))

export const setDetailLevel = (level: DetailLevel): void => {
  if (VALID.includes(level)) detailLevel.value = level
}

export const DETAIL_LEVELS = VALID
