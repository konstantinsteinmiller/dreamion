import type { DialogueDef } from '../../defs/DialogueDef'

/**
 * DIA_SAMSON — the deck conversation of the PROLOGUE cinematic. Samson is a
 * fellow adventurer out of Triantos (a distant kingdom) crossing to Dreamis to
 * join the Adventurers Guild; he cleared his hometown's 15-floor dungeon and
 * wants a real one. WorldScene opens this dialogue mid-cinematic while the
 * camera holds on the two men at the rail; the single important info carries
 * the whole scripted exchange, then the outro shots resume.
 *
 * Voice: the g2-speech-model "rare friendly soul" (§4) — a fellow underdog,
 * warm the way a travel companion is, never impressed BY the player. His
 * excitement is all for the dungeon and the loot. The hero stays laconic (§3):
 * short questions, no gushing back.
 */

const npcId = 'samson'

export const DIA_SAMSON: DialogueDef[] = [
  {
    id: 'DIA_SAMSON_VOYAGE',
    npcId,
    nr: 1,
    important: true,
    text: '…',
    run: (d) => {
      d.npc('DIA_SAMSON_VOYAGE_01', '(leans on the rail) Smell that? Salt, tar and gold. That is Dreamis ahead. Feast your eyes.')
      d.hero('DIA_SAMSON_VOYAGE_02', 'You have been staring at that shore for an hour.')
      d.npc('DIA_SAMSON_VOYAGE_03', 'Half the voyage, more like. Samson — adventurer, out of Triantos. A kingdom so far east, nobody on this tub has even heard of it.')
      d.hero('DIA_SAMSON_VOYAGE_04', 'And what drags a man across half the world?')
      d.npc('DIA_SAMSON_VOYAGE_05', 'The dungeon, what else? Triantos has one of its own, you know. I took it floor by floor — beasts, traps, the lot. Fifteen floors down, and then … nothing. Bottom. Done.')
      d.hero('DIA_SAMSON_VOYAGE_06', 'Fifteen floors sounds like plenty.')
      d.npc('DIA_SAMSON_VOYAGE_07', '(snorts) It was over in a season. The one under Dreamis, though — they say it runs a HUNDRED floors and more. No man has seen the end of it.')
      d.npc('DIA_SAMSON_VOYAGE_08', 'Every floor darker, every beast meaner. And the loot grows with the dark. Somewhere down there lies the biggest treasure in all of Dreamion — I mean to put my hands on it before some other fool does.')
      d.hero('DIA_SAMSON_VOYAGE_09', 'And anyone can just climb down?')
      d.npc('DIA_SAMSON_VOYAGE_10', 'Not anyone. The town runs a guild for it — the Adventurers Guild. You sign on, they hand you the small work first. Bounties. The upper floors. You prove you are no corpse-in-waiting, you climb the ranks — and they let you deeper.')
      d.hero('DIA_SAMSON_VOYAGE_11', 'What does the guild get out of it?')
      d.npc('DIA_SAMSON_VOYAGE_12', 'A cut, of course. Nothing is free on this island — best learn that on the boat. But their board never runs empty, and one good bounty pays better than a year behind a plough.')
      d.hero('DIA_SAMSON_VOYAGE_13', 'Then we had best not sink in sight of the harbour.')
      d.npc('DIA_SAMSON_VOYAGE_14', '(grins) Save that luck for the deep floors. We make land within the hour — find me at the guild. The first round of the good stuff is on me.')
      d.end()
    }
  }
]
