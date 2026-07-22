import type { RecipeDef } from './types'
import { SMITH_TARGETS, IRON_BAR_ID, forgedId, bluntId } from '../weaponsmith'

/**
 * Weapon-smithing domain — Smith Gorlan's taught patterns, generated from the
 * `SMITH_TARGETS` table (data/weaponsmith.ts). The four-station chain per
 * weapon:
 *
 *   `forgeIronBar`  forge       3× iron ore → iron bar        (free — the fire does the work)
 *   `smith<Key>`    anvil       bars + fittings → glowing …   (learned — Gorlan teaches it for LP)
 *   `quench<Key>`   quench      glowing … → blunt …           (learnedWith the anvil pattern)
 *   `grind<Key>`    grindstone  blunt … → the weapon          (learnedWith; apprenticeship proficiency perk)
 *
 * The quench/grind steps ride `learnedWith`, so buying ONE pattern from
 * Gorlan lights up that weapon's whole chain and nothing else — the
 * grindstone does not drown in thirteen locked rows.
 */
export const WEAPONSMITH_RECIPES: RecipeDef[] = [
  {
    id: 'forgeIronBar',
    nameKey: 'forgeIronBar',
    station: 'forge',
    inputs: [{ id: 'itmi_ironOre', count: 3 }],
    output: { id: IRON_BAR_ID, count: 1 }
  },
  ...SMITH_TARGETS.flatMap((t): RecipeDef[] => [
    {
      id: `smith${t.key}`,
      nameKey: `smith${t.key}`,
      station: 'anvil',
      inputs: [{ id: IRON_BAR_ID, count: t.bars }, ...t.extras],
      output: { id: forgedId(t), count: 1 },
      learned: true
    },
    {
      id: `quench${t.key}`,
      nameKey: `quench${t.key}`,
      station: 'quench',
      inputs: [{ id: forgedId(t), count: 1 }],
      output: { id: bluntId(t), count: 1 },
      learnedWith: `smith${t.key}`
    },
    {
      id: `grind${t.key}`,
      nameKey: `grind${t.key}`,
      station: 'grindstone',
      inputs: [{ id: bluntId(t), count: 1 }],
      output: { id: t.weaponId, count: 1 },
      learnedWith: `smith${t.key}`,
      // finishing a blade as Gorlan's apprentice trains the hand that wields it
      grantsWeaponProficiency: true
    }
  ])
]
