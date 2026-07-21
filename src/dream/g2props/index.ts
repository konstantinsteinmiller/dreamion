import { SMITHY_PROPS } from './smithy'
import { HOUSE_PROPS } from './house'
import { OUTDOOR_PROPS } from './outdoor'
import { HOUSEHOLD_PROPS } from './household'
import { CLUTTER_PROPS } from './clutter'
import { NATURE_PROPS } from './nature'
import { STONES_PROPS } from './stones'
import { DECOR_PROPS } from './decor'
import { ARCANE_PROPS } from './arcane'
import { STRUCTURE_PROPS } from './structures'
import { RICH_PROPS } from './rich'
import { HOUSING_PROPS } from './housing'
import { ARCADE_PROPS } from './arcade'
import { CAGE_PROPS } from './cage'
import { ARENA_PROPS } from './arena'
import type { G2Prop } from './kit'

/**
 * The full reinterpreted Gothic-2 object registry — every placeable prop, used
 * by the gauntlet showcase AND the in-game level editor palette. Add a new
 * category file's export here and it appears in both automatically.
 */
const RAW_PROPS: G2Prop[] = [
  ...SMITHY_PROPS,
  ...HOUSE_PROPS,
  ...OUTDOOR_PROPS,
  ...HOUSEHOLD_PROPS,
  ...CLUTTER_PROPS,
  ...NATURE_PROPS,
  ...STONES_PROPS,
  ...DECOR_PROPS,
  ...ARCANE_PROPS,
  ...STRUCTURE_PROPS,
  ...RICH_PROPS,
  ...HOUSING_PROPS,
  ...ARCADE_PROPS,
  ...CAGE_PROPS,
  ...ARENA_PROPS
]

// a few generic ids (barrel, crate, oreHeap…) exist in more than one category —
// keep the first of each so ids stay unique (they key interactables + the editor)
const seenIds = new Set<string>()
export const ALL_G2_PROPS: G2Prop[] = RAW_PROPS.filter((p) => {
  if (seenIds.has(p.id)) return false
  seenIds.add(p.id)
  return true
})

export type { G2Prop }
