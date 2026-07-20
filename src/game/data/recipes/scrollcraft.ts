import type { RecipeDef } from './types'
import { SPELLS } from '../spells'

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
/**
 * EVERY spell that has a scroll item gets a scroll-writing recipe, derived from
 * the SPELLS table so the set can never drift out of sync (add a spell → its
 * recipe appears). Reagents are 1 blank sheet + arcane plants whose count grows
 * with the spell's magic circle (a stronger scroll costs more to inscribe). The
 * FIREBALL recipe keeps its authored id/reagents (it is the starter the Haynold
 * quest hands over); the rest are generated.
 *
 * For TESTING every recipe ships `learned: true` so the whole tree is craftable
 * at the scroll desk without first tracking down each recipe scroll. (The
 * per-recipe learn gate still exists in the type for a later content pass.)
 */
const writeRecipeId = (scrollItem: string): string => {
  // recipe ids are their OWN namespace (unrelated to the itsc_/itru_ item-id
  // prefixes) — strip the item-id prefix so recipe ids read `writeScrollFire`,
  // not `writeItsc_scrollFire`.
  const bare = scrollItem.replace(/^itsc_/, '')
  return `write${bare.charAt(0).toUpperCase()}${bare.slice(1)}`
}

export const SCROLLCRAFT_RECIPES: RecipeDef[] = Object.values(SPELLS)
  .filter((s) => !!s.scrollItem)
  .map((s) => ({
    id: s.scrollItem === 'itsc_scrollFireball' ? 'writeScrollFireball' : writeRecipeId(s.scrollItem!),
    nameKey: s.scrollItem === 'itsc_scrollFireball' ? 'writeScrollFireball' : writeRecipeId(s.scrollItem!),
    station: 'scrollDesk' as const,
    // 1 blank sheet + arcane plants; heavier spells (higher circle) need more
    inputs: [
      { id: 'itmi_scrollBlank', count: 1 },
      { id: 'itfo_manaHerb', count: 1 + s.circle },
      { id: 'itfo_manaRoot', count: Math.max(1, Math.ceil(s.circle / 2)) }
    ],
    output: { id: s.scrollItem!, count: 1 },
    talent: { id: 'scrollwriting' as const, min: 1 },
    learned: true
  }))
