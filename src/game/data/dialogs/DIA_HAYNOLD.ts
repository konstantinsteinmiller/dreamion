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
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_01', 'I see you are interested in learning the art of magic scroll writing, it is a fine art. Every new magic scroll starts with a recipe, that you can find or buy from traders — I myself am selling a few of them.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_02', 'Read the recipe scroll carefully and memorize the ingredients, as they are crucial for the success of the scroll writing process. Before you begin, you need a blank scroll and the ingredients for the recipe. Use the mortar to pulverize the ingredients and mix them with a bit of alcohol from the writing desk to create a magic ink.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_03', 'Once you have the magic ink, you can start to write the magic scroll by drawing the magical rune from the recipe letter.')
      d.npc('DIA_HAYNOLD_SCROLLWRITING_LEARN_04', 'This is basically all you need to know to start writing your first magic scroll. I will give you a small quest to gather the ingredients for your first scroll recipe. Here — take this recipe with you.')
      d.end()
    },
    onFinished: (d) => {
      // the first recipe scroll (reading it reveals the reagents — see useItem)
      d.giveItem('recipeScrollFireball', 1)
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
      d.npc('DIA_HAYNOLD_HELLO_01', 'Mm — one moment, do not tread on the loose folios. There. You are not one of the mages; I would remember the robe. What brings you up my stair?')
      d.hero('DIA_HAYNOLD_HELLO_02', 'They said a scribe keeps this floor.')
      d.npc('DIA_HAYNOLD_HELLO_03', 'A scribe, yes — Haynold, if a name helps. I copy the tower\'s books and, when the ink and the will align, I write scrolls. Which is likely why you climbed all this way.')
    }
  },

  // ── The teaching topic — the user's flow, in his voice ──
  {
    id: 'DIA_HAYNOLD_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something?',
    run: (d) => {
      d.hero('DIA_HAYNOLD_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_HAYNOLD_TEACH_02', 'I can teach you to WRITE — scroll-writing, the craft of binding a spell to vellum so an ordinary hand can loose it once. Not the casting; the making.')
      d.npc('DIA_HAYNOLD_TEACH_03', 'It is a patient art. A blank sheet, the right reagents for the spell\'s element, a steady desk, and no draught to smear the ink. Learn it from me and the scroll desk is yours to use.')
      d.npc('DIA_HAYNOLD_TEACH_04', 'The knowing costs you Learning Points, as all real knowing does. So — shall I teach you to write?')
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
    text: 'Show me what you have written (Trade)',
    run: (d) => {
      d.hero('DIA_HAYNOLD_TRADE_01', 'Show me what you have written.')
      d.npc('DIA_HAYNOLD_TRADE_02', 'Here you go.')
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
      d.npc('DIA_HAYNOLD_SCROLLS_02', 'A rune is a vessel — it holds the spell and gives it back each time you pay the mana in full. A scroll is a letter. You read it once, the words spend themselves, and the sheet is ash.')
      d.npc('DIA_HAYNOLD_SCROLLS_03', 'But a letter asks far less of the reader. A scroll draws only a fraction of the mana a rune demands — that is the gift for its being spent. A cornered swordsman with no circle at all can loose a fireball from one, once. That once has saved lives.')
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
      d.say('DIA_HAYNOLD_REAGENTS_02 // Fire-herb and fire-root, bruised into the ink — the plant remembers the element, and the vellum learns it. Bind the wrong herb and you get a very expensive shopping list, not a fireball.')
      d.say('DIA_HAYNOLD_REAGENTS_03 // Bring the sheet and the herbs to the desk and the words nearly write themselves. Nearly. The steady hand is still yours to provide.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_HAYNOLD_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I will leave you to your reading. (END)',
    run: (d) => d.end()
  }
]
