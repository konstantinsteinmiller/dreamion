import type { DialogueDef } from '../../defs/DialogueDef'
import { DIA_GUILDMASTER } from './DIA_GUILDMASTER'
import { DIA_THEODOR } from './DIA_THEODOR'
import { DIA_LEONIRAS } from './DIA_LEONIRAS'
import { DIA_KONSTANTIN } from './DIA_KONSTANTIN'
import { DIA_ARMORER } from './DIA_ARMORER'
import { DIA_ALCHEMIST } from './DIA_ALCHEMIST'
import { DIA_BARRACKS_OFFICER } from './DIA_BARRACKS_OFFICER'

// Translation tables (parallel scripts) — a bare side-effect import registers
// each locale's `{ ID: text }` map with the dialogue translation registry. Add a
// `DIA_<NPC>.<locale>.ts` file and import it here; text + voice-over then switch
// with the UI language. `pnpm dia:translate <locale>` emits the ID stubs.
import './DIA_GUILDMASTER.de'

/**
 * Registry of the hand-authored, voice-over-ready NPC dialogs (Gothic-2 inline
 * style). Add a new `DIA_<NPC>.ts` file and import it here — that's the only
 * wiring needed; registration + the voice-over tooling pick it up automatically.
 */
export const NPC_DIALOGS: DialogueDef[] = [
  ...DIA_GUILDMASTER,
  // the teachers — each asks-and-answers before opening the learning menu
  // (Gothic 2 learned through conversation, never through a bare interactable)
  ...DIA_THEODOR,
  ...DIA_LEONIRAS,
  ...DIA_KONSTANTIN,
  ...DIA_ARMORER,
  // Alchemist Vera — merchant AND trainer: teaches the alchemy brews for LP
  ...DIA_ALCHEMIST,
  // the officer of the watch — the raised-arms fine is settled in conversation
  ...DIA_BARRACKS_OFFICER
]
