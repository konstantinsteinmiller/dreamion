import type { RecipeDef } from './types'

/**
 * Jewelry domain — the goldsmith's workbench chain (Jeweler Isolde's trade).
 * Gems (cut from the deep's greatest monsters — see data/trophies.ts) and gold
 * ore (mined) are worked into rings and amulets.
 *
 * Two tiers:
 *   • the OPEN pieces — plain str/dex rings and a mana amulet — anyone with the
 *     materials and a workbench can make, exactly as basic smithing/armour
 *     crafting are open to all (see leather.ts / smithing.ts). No talent gate:
 *     the barrier is the gems, not permission.
 *   • the two MASTERWORKS (`learned: true`) — the Sovereign's Solitaire and the
 *     Heart of the Deep — are the pinnacle of the craft. They are hidden at the
 *     bench until LEARNED, and taught by NO ONE but Isolde, to NO ONE but her
 *     committed apprentice (see data/trainers.ts `isolde`, `apprenticeOnly`).
 *     Their ingredients are correspondingly rare: a fistful of gems, a heap of
 *     gold, and a deep-dungeon material (King's Sorrel / a bear's fell).
 *
 * See jeweler-job.md.
 */
export const JEWELRY_RECIPES: RecipeDef[] = [
  // ── the open pieces: gem + gold ore → a modest enchanted band ──
  {
    id: 'craftRingStr',
    nameKey: 'craftRingStr',
    station: 'workbench',
    inputs: [{ id: 'itmi_gem', count: 1 }, { id: 'itmi_goldOre', count: 3 }],
    output: { id: 'itri_ringStr', count: 1 }
  },
  {
    id: 'craftRingDex',
    nameKey: 'craftRingDex',
    station: 'workbench',
    inputs: [{ id: 'itmi_gem', count: 1 }, { id: 'itmi_goldOre', count: 3 }],
    output: { id: 'itri_ringDex', count: 1 }
  },
  {
    id: 'craftAmuletMana',
    nameKey: 'craftAmuletMana',
    station: 'workbench',
    inputs: [{ id: 'itmi_gem', count: 2 }, { id: 'itmi_goldOre', count: 4 }],
    output: { id: 'itam_amuletMana', count: 1 }
  },

  // ── the two MASTERWORKS — learned only from Isolde, by her apprentice ──
  {
    id: 'craftRingSovereign',
    nameKey: 'craftRingSovereign',
    station: 'workbench',
    inputs: [{ id: 'itmi_gem', count: 4 }, { id: 'itmi_goldOre', count: 8 }, { id: 'itfo_kingsSorrel', count: 1 }],
    output: { id: 'itri_ringSovereign', count: 1 },
    learned: true
  },
  {
    id: 'craftAmuletAbyssal',
    nameKey: 'craftAmuletAbyssal',
    station: 'workbench',
    inputs: [{ id: 'itmi_gem', count: 5 }, { id: 'itmi_goldOre', count: 10 }, { id: 'ittr_fur', count: 1 }],
    output: { id: 'itam_amuletAbyssal', count: 1 },
    learned: true
  }
]
