import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { playerStats } from '../../stats'
import { addNote, startQuest } from '../../systems/quests'

/**
 * DIA_HAYNOLD — Haynold, the scribe of the Mage Tower's living floor.
 *
 * A bookish, distractible scholar who would rather be reading than talking, and
 * who treats a spell scroll as a piece of writing before it is a weapon. He is
 * both a MERCHANT (written scrolls, blank vellum, the fire reagents his recipes
 * take — see merchants.ts `haynold`) and a TRAINER: he teaches the single
 * `scrollwriting` talent for Learning Points, which unlocks the scroll desk.
 *
 * The teaching flow mirrors the armourer/alchemist: a "Can you teach me
 * something?" topic answers in his voice, then in `onFinished` emits
 * `trainer:open` so TrainerPanel opens AFTER the line plays (never from `run` —
 * see DIA_THEODOR / DIA_ARMORER for why). The trade topic calls `d.trade()`.
 *
 * He deliberately never states his own name — the world spot's display name
 * ("Haynold") is set in `dreamisWorld.ts` and these lines must agree.
 */

const npcId = 'haynold'

export const DIA_HAYNOLD: DialogueDef[] = [
  // ── The immersive learn hand-off ──
  // Fires the instant the scribe SKILL is bought: TrainerPanel emits
  // `trainer:learned`, the scene closes the menu and re-opens Haynold, and this
  // IMPORTANT info auto-runs (lowest nr, so it beats the greeting) exactly once
  // — `!knowsDia(ownId)` retires it after. It hands over the first recipe scroll,
  // writes the "Magic Scroll Writing" journal note and opens the first quest.
  {
    id: 'DIA_HAYNOLD_SCROLLWRITING_LEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      playerStats.value.skills.scrollwriting >= 1 && !d.knowsDia('DIA_HAYNOLD_SCROLLWRITING_LEARN'),
    run: (d) => {
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_01', 'So you mean to WRITE. Then listen, I say this once: every scroll begins with a recipe — find one, or buy one. I sell a few myself.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_02', 'Read the recipe and memorize its ingredients — get them wrong and the work is wasted. You need a blank scroll and the reagents: pound them in the mortar, stir them into a little alcohol from the writing desk. That is your magic ink.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_03', 'With the ink made, you draw the rune from the recipe letter onto the sheet. That is the whole art — the rest is a steady hand.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_04', 'That is all a beginner needs to know. Gather the ingredients for your first recipe — call it an exercise. Here, take it.')
      d.end()
    },
    onFinished: (d) => {
      // the first recipe scroll (reading it reveals the reagents — see useItem)
      d.giveItem('itwr_recipeScrollFireball', 1)
      // the how-to guide lives in the journal's Notes tab…
      addNote('n_scrollwriting', 'note.scrollwriting.name', 'note.scrollwriting.text')
      // …and the gather task in the Active tab (e2 fills in once the recipe is read)
      startQuest('q_firstScrolls', 'quest.firstScrolls.name', 'quest.firstScrolls.e1')
    }
  },

  // ── IMPORTANT greeting ──
  {
    id: 'DIA_HAYNOLD_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_HAYNOLD_HELLO_01', '(without looking up) Mind the folios — they are in order. MY order. You are no mage; the robe would be missing. Well?')
      d.hero('DIA_HAYNOLD_HELLO_02', 'They say a scribe keeps this floor.')
      d.npc('DIA_HAYNOLD_HELLO_03', 'They say rightly. Haynold — I copy the tower\'s books and I write scrolls, which is more than you will ever manage. Speak quickly, the ink is drying.')
    }
  },

  // ── The teaching topic — the user's flow, in his voice ──
  {
    id: 'DIA_HAYNOLD_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something? (Learn)',
    run: (d) => {
      d.hero('DIA_HAYNOLD_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_HAYNOLD_TEACH_02', 'You? Hm. Scroll-writing, perhaps — binding a spell to vellum so even an ordinary hand can loose it once. The making, not the casting.')
      d.npc('DIA_HAYNOLD_TEACH_03', 'It is a patient art, and patience is rare in your sort. A blank sheet, the right reagents, a steady desk. Master it and the scroll desk is yours.')
      d.npc('DIA_HAYNOLD_TEACH_04', 'Knowledge is never free, boy — it costs Learning Points, as all real knowing does. So. Shall I bother?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'haynold' }) }
  },

  // ── Trade — he sells scrolls, blanks and reagents (C_INFO.trade) ──
  {
    id: 'DIA_HAYNOLD_TRADE',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Show me what you have written. (Trade)',
    run: (d) => {
      d.hero('DIA_HAYNOLD_TRADE_01', 'Show me what you have written.')
      d.npc('DIA_HAYNOLD_TRADE_02', 'Look, then. But you PAY before you touch anything.')
      d.trade()
    }
  },

  // ── Flavour: what a scroll actually is ──
  {
    id: 'DIA_HAYNOLD_SCROLLS',
    npcId,
    nr: 4,
    permanent: true,
    text: 'How is a scroll different from a rune?',
    run: (d) => {
      d.hero('DIA_HAYNOLD_SCROLLS_01', 'How is a scroll different from a rune?')
      d.npc('DIA_HAYNOLD_SCROLLS_02', 'A rune is a vessel — it gives the spell back each time, if you pay the mana in full. A scroll is a letter. Read once, spent, ash.')
      d.npc('DIA_HAYNOLD_SCROLLS_03', 'But a scroll asks only a fraction of the mana. Even a swordsman with no circle at all can loose a fireball from one — ONCE. Even you, probably.')
    }
  },

  // ── Flavour: the reagents ──
  {
    id: 'DIA_HAYNOLD_REAGENTS',
    npcId,
    nr: 5,
    permanent: true,
    text: 'What do you write a fire scroll with?',
    run: (d) => {
      d.say('DIA_HAYNOLD_REAGENTS_01 // > What do you write a fire scroll with?')
      d.say('DIA_HAYNOLD_REAGENTS_02 // Fire-herb and fire-root, bruised into the ink. Bind the wrong herb and you have an expensive shopping list, not a fireball.')
      d.say('DIA_HAYNOLD_REAGENTS_03 // Bring sheet and herbs to the desk and the words nearly write themselves. Nearly. The steady hand must be yours — which worries me.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_HAYNOLD_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you to your books. (END)',
    run: (d) => d.end()
  }
]
