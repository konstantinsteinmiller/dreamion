import type { RecipeDef } from './types'

/**
 * Woodwork domain — felled stems split down at the bench outside the farmhouse.
 * Deliberately UNGATED (no talent, no scroll): the lumber loop's reward has to
 * be reachable the moment the player buys an axe, and every output here is a
 * consumable the town already sells — the bench makes them cheaper for a
 * woodcutter, it does not unlock anything new.
 */
export const WOODWORK_RECIPES: RecipeDef[] = [
  {
    id: 'carveArrows',
    nameKey: 'carveArrows',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 1 }],
    output: { id: 'arrow', count: 10 }
  },
  {
    id: 'carveBolts',
    nameKey: 'carveBolts',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 1 }],
    output: { id: 'bolt', count: 8 }
  },
  {
    id: 'carveTorches',
    nameKey: 'carveTorches',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 2 }],
    output: { id: 'torch', count: 3 }
  }
]
