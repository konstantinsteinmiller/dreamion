import type { DialogueDef } from '../../defs/DialogueDef'

/**
 * DIA_CARLSON — the harbour hand who receives the player fresh off the
 * prologue ship. WorldScene auto-opens the important greet the moment the
 * intro fades in on the dock (and never again); afterwards he stands the
 * harbour as a normal talkable NPC.
 *
 * Voice: g2-speech-model ambient-citizen register — dry, unimpressed,
 * mind-your-own-business. His "welcome" is a once-over and a warning; the
 * town's pride in its 100-floor dungeon leaks through as matter-of-fact
 * boasting, never as courtesy to a nobody off a boat.
 */

const npcId = 'carlson'

export const DIA_CARLSON: DialogueDef[] = [
  // ── the landing greet — auto-opened by the intro, one shot ──
  {
    id: 'DIA_CARLSON_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: '…',
    run: (d) => {
      d.npc('DIA_CARLSON_HELLO_01', '(looks you up and down) Fresh off the merchantman, eh? Another one for the hole in the ground. I can tell by the look — half hunger, half gold-fever.')
      d.hero('DIA_CARLSON_HELLO_02', 'The hole in the ground?')
      d.npc('DIA_CARLSON_HELLO_03', 'The DUNGEON, man. A hundred floors and more, straight down into the dark. Biggest thing this island has — folk cross half the world just to die in it.')
      d.npc('DIA_CARLSON_HELLO_04', 'The whole town lives off that pit, one way or another. Me included — somebody has to haul what you treasure-chasers leave on the quay.')
      d.hero('DIA_CARLSON_HELLO_05', 'I will try not to die in it, then.')
      d.npc('DIA_CARLSON_HELLO_06', '(dry) They all say that. The ones who listen last longer. Carlson — I work the harbour. You want anything above water, ask me. You want the pit, ask the guild.')
    }
  },

  // ── directions to the Adventurers Guild ──
  {
    id: 'DIA_CARLSON_GUILD',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Where do I find the Adventurers Guild?',
    run: (d) => {
      d.hero('DIA_CARLSON_GUILD_01', 'Where do I find this guild?')
      d.npc('DIA_CARLSON_GUILD_02', 'Through the Harbour Gate and straight up the main street — all the way. Past the market, past the fountain plaza, keep climbing till you near the north wall.')
      d.npc('DIA_CARLSON_GUILD_03', 'Big hall on the east side, banners over the door. You cannot miss it — and if you reach the north gate, you HAVE missed it, and half the street saw you do it.')
      d.hero('DIA_CARLSON_GUILD_04', 'Noted.')
      d.npc('DIA_CARLSON_GUILD_05', 'Talk to the Guildmistress at the desk. And keep your hands off the market stalls on the way up — the militia here does not joke.')
    }
  },

  // ── the town's great attraction ──
  {
    id: 'DIA_CARLSON_DUNGEON',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Tell me about the dungeon.',
    run: (d) => {
      d.hero('DIA_CARLSON_DUNGEON_01', 'This dungeon of yours — what should I know?')
      d.npc('DIA_CARLSON_DUNGEON_02', 'Not mine, thank the gods. A hundred floors and more, and every one meaner than the last. Nobody has seen the bottom — plenty have seen the first floor from the wrong side of their own blood.')
      d.npc('DIA_CARLSON_DUNGEON_03', 'The way down is in town, past the plaza. But the guild keeps the ledger on who goes deep — no rank, no depth. That order keeps the coffins to a manageable number.')
      d.hero('DIA_CARLSON_DUNGEON_04', 'And the treasure?')
      d.npc('DIA_CARLSON_DUNGEON_05', '(shrugs) Real enough. Wealth comes up that shaft every week — on some weeks, more of it than bodies. That is the whole town, stranger: gold going up, fools going down.')
    }
  },

  // ── the lay of the town ──
  {
    id: 'DIA_CARLSON_TOWN',
    npcId,
    nr: 4,
    permanent: true,
    text: 'What should I know about the town?',
    run: (d) => {
      d.hero('DIA_CARLSON_TOWN_01', 'Anything worth knowing about the town itself?')
      d.npc('DIA_CARLSON_TOWN_02', 'Market district sits behind the Harbour Gate — traders, the barracks, the tavern. Artisans in mid-town: smith, armoury, alchemist. The fine folk keep to the upper town and the plateau by the castle. They will smell the fish on you before they see you.')
      d.npc('DIA_CARLSON_TOWN_03', 'Doors lock at ten bells and the watch walks all night. Whatever you do after dark — do it quietly, or the fine will eat your bounty money.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_CARLSON_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'That is all I needed. (END)',
    run: (d) => d.end()
  }
]
