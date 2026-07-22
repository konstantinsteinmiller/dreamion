/**
 * SVM — the "Sound Voice Module": Gothic 2's ambient MONOLOG one-liners that
 * NPCs and monsters bark outside of a conversation (greetings, aggro shouts,
 * pain, victory, idle mutterings). Each line has a stable LINE_ID that is also
 * its voice-over file name, played the same drag-and-drop way as dialogue:
 *   `public/speech/<locale>/svm/<SVM_ID>.ogg`
 *
 * Add a line here → it shows up in `voice-over-todo.md` and speaks the moment
 * you drop the matching .ogg in. `category` only groups the todo list.
 */

export type SvmCategory = 'greeting' | 'combat' | 'idle' | 'monster' | 'preach'

export interface SvmLine {
  /** LINE_ID — the voice-over file base name (…/svm/<id>.ogg). */
  id: string
  /** Inline subtitle text (the source, also the fallback caption). */
  text: string
  category: SvmCategory
}

export const SVM_LINES: SvmLine[] = [
  // ── generic townsfolk greetings (barked when the hero comes near) ──
  { id: 'SVM_GREETING_01', text: 'Well met, traveller.', category: 'greeting' },
  { id: 'SVM_GREETING_02', text: 'Good to see a friendly face.', category: 'greeting' },
  { id: 'SVM_GREETING_03', text: 'Mind how you go.', category: 'greeting' },

  // ── guard / militia barks ──
  { id: 'SVM_GUARD_WATCH', text: "I've got my eye on you.", category: 'greeting' },
  { id: 'SVM_GUARD_MOVE', text: 'Move along, adventurer.', category: 'idle' },

  // ── idle mutterings ──
  { id: 'SVM_IDLE_01', text: 'Another cold day in Dreamis.', category: 'idle' },
  { id: 'SVM_IDLE_02', text: 'The portals have been restless of late.', category: 'idle' },

  // ── the hero's own combat barks ──
  { id: 'SVM_HERO_AGGRO', text: 'Come on, then!', category: 'combat' },
  { id: 'SVM_HERO_HIT', text: 'Argh!', category: 'combat' },
  { id: 'SVM_HERO_VICTORY', text: 'Is that all you had?', category: 'combat' },
  // the hero's pain grunts — one plays at random every time he takes a hit
  { id: 'SVM_HIT_01', text: 'Arghh!', category: 'combat' },
  { id: 'SVM_HIT_02', text: 'Ngh!', category: 'combat' },
  { id: 'SVM_HIT_03', text: 'Aah!', category: 'combat' },
  // the hero muttering to himself (German voice-over → …/de/svm/<id>.ogg):
  { id: 'SVM_DOOR_LOCKED', text: 'Closed!', category: 'idle' }, // locked, no lockpicks
  { id: 'SVM_LOCKPICK_BROKE', text: 'Damn it!', category: 'idle' }, // a pick snapped
  { id: 'SVM_LOCKPICKING_NEED_LEARN', text: "I don't know how that works?", category: 'idle' }, // tried a lock unlearned
  { id: 'SVM_KNOCKED_OUT', text: 'Aargh…', category: 'combat' }, // ~2 s pained whine on a KO

  // ── monster aggro roars (the dungeon; drives floor-8 ice beasts) ──
  { id: 'SVM_MONSTER_AGGRO', text: '*a hungry snarl*', category: 'monster' },
  { id: 'SVM_WOLF_HOWL', text: '*a rising howl*', category: 'monster' },
  { id: 'SVM_ICEGOLEM_AGGRO', text: '*the ice groans and cracks as it wakes*', category: 'monster' },
  { id: 'SVM_ICEBEAR_ROAR', text: '*a frost-throated roar*', category: 'monster' },

  // ── the HERALD (mage-priest) — an SVM-only preacher by the fountain who warns
  //    the town of the evil festering in the dungeon below (a test character) ──
  { id: 'SVM_HERALD_01', text: 'Hear me, people of Dreamis! A darkness stirs in the depths below!', category: 'preach' },
  { id: 'SVM_HERALD_02', text: 'The portals bleed with corruption — the dungeon is a wound in the world!', category: 'preach' },
  { id: 'SVM_HERALD_03', text: 'Each floor descends nearer the heart of evil. Turn back, ye who would delve!', category: 'preach' },
  { id: 'SVM_HERALD_04', text: 'The ice, the fire, the rot — all masks of the one Shadow that hungers below!', category: 'preach' },
  { id: 'SVM_HERALD_05', text: 'Repent! Gold won in the dark is but a chain forged around the soul!', category: 'preach' },
  { id: 'SVM_HERALD_06', text: 'I have gazed into the abyss, and the abyss has whispered my name!', category: 'preach' },
  { id: 'SVM_HERALD_07', text: 'Guard your hearts, adventurers — the deeper you go, the less of you returns.', category: 'preach' },
  { id: 'SVM_HERALD_08', text: 'Only vigilance holds back the tide. Do not sleep! Do not forget the evil below!', category: 'preach' },

  // ── the five adventurers, chatting on the guild mezzanine (partyScene) ──
  { id: 'SVM_PARTY_CHAT_1', text: 'Floor six again yesterday. The wargs are getting bolder.', category: 'idle' },
  { id: 'SVM_PARTY_CHAT_2', text: 'If the guild raised the bounty rates, I could afford a decent whetstone.', category: 'idle' },
  { id: 'SVM_PARTY_CHAT_3', text: "I'm not saying it was a hundred floors. I'm saying nobody has counted.", category: 'idle' },
  { id: 'SVM_PARTY_CHAT_4', text: 'One good raid. One. Then I drink for a week.', category: 'idle' },
  { id: 'SVM_PARTY_CHAT_5', text: 'You hold the line, I take the flank. It has never once worked, but the plan is sound.', category: 'idle' },
  // party-life barks
  { id: 'SVM_PARTY_HEAL', text: 'Hold still — the light has you.', category: 'combat' },
  { id: 'SVM_PARTY_SUMMON', text: 'Come through, friend. We need you.', category: 'combat' },
  { id: 'SVM_PARTY_BETRAYED', text: 'You raise a hand against your OWN? We are done. Forever.', category: 'combat' }
]

/** The herald's sermon lines, cycled by the town scene's preaching tick. */
export const HERALD_SVM_IDS: string[] = SVM_LINES.filter((l) => l.category === 'preach').map((l) => l.id)
