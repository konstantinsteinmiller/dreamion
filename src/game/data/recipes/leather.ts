import type { RecipeDef } from './types'

/**
 * Leather domain — the tanning-rack chain (raw skins → leather → hardened
 * leather) and the workbench armour chain that consumes it. `armorCraft` is
 * tiered 1..3, so each armour tier gates on one more learned tier than the last.
 * See armorer-job.md.
 */
export const LEATHER_RECIPES: RecipeDef[] = [
  // ── leather-working: raw skins → leather → hardened leather at the rack ──
  {
    id: 'tanSkin',
    nameKey: 'tanSkin',
    station: 'tanningRack',
    inputs: [{ id: 'skin', count: 3 }],
    output: { id: 'leather', count: 1 },
    talent: { id: 'tanning', min: 1 }
  },
  {
    id: 'hardenLeather',
    nameKey: 'hardenLeather',
    station: 'tanningRack',
    inputs: [{ id: 'leather', count: 2 }],
    output: { id: 'hardenedLeather', count: 1 },
    talent: { id: 'hardening', min: 1 }
  },
  // ── armour crafting: the workbench chain. `armorCraft` is tiered 1..3, so
  //    each armour tier gates on one more learned tier than the last.
  {
    id: 'craftArmorLight',
    nameKey: 'craftArmorLight',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 4 }],
    output: { id: 'armorLeatherLight', count: 1 },
    talent: { id: 'armorCraft', min: 1 }
  },
  {
    id: 'craftArmorMedium',
    nameKey: 'craftArmorMedium',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 6 }, { id: 'hardenedLeather', count: 2 }],
    output: { id: 'armorLeatherMedium', count: 1 },
    talent: { id: 'armorCraft', min: 2 }
  },
  {
    id: 'craftArmorHeavy',
    nameKey: 'craftArmorHeavy',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 4 }, { id: 'hardenedLeather', count: 6 }],
    output: { id: 'armorLeatherHeavy', count: 1 },
    talent: { id: 'armorCraft', min: 3 }
  }
]
