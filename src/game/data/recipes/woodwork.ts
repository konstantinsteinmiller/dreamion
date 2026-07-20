import type { RecipeDef } from './types'

/**
 * Woodwork domain — felled stems split down at the woodcutter's bench (on open
 * ground just outside the east wall, by the rich plateau's foot).
 * Deliberately UNGATED (no talent, no scroll): the lumber loop's reward has to
 * be reachable the moment the player buys an axe.
 *
 * Two-step chain: a stem splits into a bundle of `woodStick` shafts, and those
 * shafts + a little iron become bolts, arrows or lockpicks. The bench makes
 * these cheaper for a woodcutter; it does not unlock anything the town can't
 * otherwise sell.
 */
export const WOODWORK_RECIPES: RecipeDef[] = [
  {
    // The base split: one felled stem → a bundle of 20 shafts, the shared stock
    // every other bench recipe draws from.
    id: 'splitSticks',
    nameKey: 'splitSticks',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 1 }],
    output: { id: 'woodStick', count: 20 }
  },
  {
    id: 'fletchBolts',
    nameKey: 'fletchBolts',
    station: 'woodwork',
    inputs: [{ id: 'woodStick', count: 20 }, { id: 'ironOre', count: 1 }],
    output: { id: 'bolt', count: 20 }
  },
  {
    id: 'fletchArrows',
    nameKey: 'fletchArrows',
    station: 'woodwork',
    inputs: [{ id: 'woodStick', count: 20 }, { id: 'ironOre', count: 1 }],
    output: { id: 'arrow', count: 20 }
  },
  {
    id: 'carveLockpicks',
    nameKey: 'carveLockpicks',
    station: 'woodwork',
    inputs: [{ id: 'woodStick', count: 10 }, { id: 'ironOre', count: 3 }],
    output: { id: 'lockpick', count: 10 }
  }
]
