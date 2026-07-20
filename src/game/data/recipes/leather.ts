import type { RecipeDef } from './types'

/**
 * Leather domain — the tanning-rack chain (raw skins → leather → hardened
 * leather) and the workbench armour chain that consumes it. `armorCraft` is
 * tiered 1..3, so each armour tier gates on one more learned tier than the last.
 * Ingredient spec (Armourer Dorn's trade): light = 4× leather; medium = 6×
 * leather + 10× ironOre; heavy = 6× hardenedLeather + 30× ironOre. The higher
 * tiers are riveted onto an iron frame, hence the ore. See armorer-job.md.
 */
export const LEATHER_RECIPES: RecipeDef[] = [
  // ── leather-working: raw skins → leather → hardened leather at the rack ──
  {
    id: 'tanSkin',
    nameKey: 'tanSkin',
    station: 'tanningRack',
    inputs: [{ id: 'itmi_skin', count: 3 }],
    output: { id: 'itmi_leather', count: 1 },
    talent: { id: 'tanning', min: 1 }
  },
  {
    id: 'hardenLeather',
    nameKey: 'hardenLeather',
    station: 'tanningRack',
    inputs: [{ id: 'itmi_leather', count: 2 }],
    output: { id: 'itmi_hardenedLeather', count: 1 },
    talent: { id: 'hardening', min: 1 }
  },
  // ── armour crafting: the workbench chain. `armorCraft` is tiered 1..3, so
  //    each armour tier gates on one more learned tier than the last.
  {
    id: 'craftArmorLight',
    nameKey: 'craftArmorLight',
    station: 'workbench',
    inputs: [{ id: 'itmi_leather', count: 4 }],
    output: { id: 'itar_armorLeatherLight', count: 1 },
    talent: { id: 'armorCraft', min: 1 }
  },
  {
    id: 'craftArmorMedium',
    nameKey: 'craftArmorMedium',
    station: 'workbench',
    inputs: [{ id: 'itmi_leather', count: 6 }, { id: 'itmi_ironOre', count: 10 }],
    output: { id: 'itar_armorLeatherMedium', count: 1 },
    talent: { id: 'armorCraft', min: 2 }
  },
  {
    id: 'craftArmorHeavy',
    nameKey: 'craftArmorHeavy',
    station: 'workbench',
    inputs: [{ id: 'itmi_hardenedLeather', count: 6 }, { id: 'itmi_ironOre', count: 30 }],
    output: { id: 'itar_armorLeatherHeavy', count: 1 },
    talent: { id: 'armorCraft', min: 3 }
  }
]
