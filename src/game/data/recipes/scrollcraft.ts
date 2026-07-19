import type { RecipeDef } from './types'

/**
 * Scroll-writing domain — inscribing a spell onto a blank vellum sheet at the
 * SCROLL DESK (station kind 'scrollDesk'), the mage Haynold's craft.
 *
 * A scroll is a one-use sheet (see usePlayerCombat: scroll casts consume the
 * item and cost only a fraction of the rune's mana). Writing one takes a
 * `scrollBlank` plus reagents that carry the spell's element, so the value of
 * the finished scroll sits above its inputs.
 *
 * Writing a scroll takes BOTH gates:
 *   • the base `scrollwriting` SKILL (talent, min 1) — Haynold teaches it for LP;
 *     it is the "you are a scribe now" gate to the whole craft, and learning it
 *     hands you your first recipe + opens the "My first magic scrolls" quest
 *     (see DIA_HAYNOLD_SCROLLWRITING_LEARN), and
 *   • the per-recipe `learned` flag — each recipe is learnt by READING its
 *     recipe-scroll item (`use: learnRecipe`, found or bought from Haynold).
 * You need the skill AND the recipe; the recipe alone (or the skill alone) is
 * not enough.
 *
 * Starter recipe: the FIREBALL scroll. Its reagents are the "Fire Herb" line
 * (`manaHerb`, `manaRoot` — displayed as Fire Herb / Fire Root, the arcane
 * fire-flavoured plants) which already exist in items.ts; nothing new is
 * invented. One blank + two fire herbs + one fire root writes one scroll.
 */
export const SCROLLCRAFT_RECIPES: RecipeDef[] = [
  {
    id: 'writeScrollFireball',
    nameKey: 'writeScrollFireball',
    station: 'scrollDesk',
    // 1 blank sheet + the fire-flavoured arcane plants (Fire Herb ×2, Fire
    // Root ×1) whose element matches the spell being bound onto the vellum
    inputs: [
      { id: 'scrollBlank', count: 1 },
      { id: 'manaHerb', count: 2 },
      { id: 'manaRoot', count: 1 }
    ],
    output: { id: 'scrollFireball', count: 1 },
    talent: { id: 'scrollwriting', min: 1 }, // the base scribe skill
    learned: true // AND read the recipe scroll (Haynold gives the first one)
  }
]
