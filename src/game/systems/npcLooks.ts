import { getState, setState } from '@/use/useEpicState'
import { DREAM_NPC_LOOKS_KEY } from '@/keys'

/**
 * Each NPC gets a random appearance VARIANT (one of the pre-rendered villager
 * looks, `npc-v{i}`) assigned ONCE on first creation and then persisted, so a
 * character always looks the same across sessions. New NPCs (or all of them,
 * the first time this ships) roll a fresh look on their first sighting.
 */
export const VILLAGER_VARIANTS = 16

const load = (): Record<string, number> => {
  const raw = getState<Record<string, number>>(DREAM_NPC_LOOKS_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}
let looks = load()

/** The variant index for `id`, assigning + persisting a random one if new. */
export const npcLookVariant = (id: string): number => {
  if (typeof looks[id] === 'number') return looks[id]!
  const v = Math.floor(Math.random() * VILLAGER_VARIANTS)
  looks = { ...looks, [id]: v }
  setState(DREAM_NPC_LOOKS_KEY, looks)
  return v
}

/** Texture ids for a variant: [idle, walk, back]. */
export const npcLookTextures = (variant: number): [string, string, string] =>
  [`npc-v${variant}`, `npc-v${variant}-walk`, `npc-v${variant}-back`]

/** The town militia's shared look — a studded gambeson with red cloth patches,
 *  worn by every guard so the watch is recognizable at a glance. */
export const MILITIA_TEXTURES: [string, string, string] = ['npc-militia', 'npc-militia-walk', 'npc-militia-back']

export const reloadNpcLooks = (): void => { looks = load() }
