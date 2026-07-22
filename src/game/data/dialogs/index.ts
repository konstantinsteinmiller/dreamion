import type { DialogueDef } from '../../defs/DialogueDef'
import { DIA_GUILDMASTER } from './DIA_GUILDMASTER'
import { DIA_THEODOR } from './DIA_THEODOR'
import { DIA_LEONIRAS } from './DIA_LEONIRAS'
import { DIA_KONSTANTIN } from './DIA_KONSTANTIN'
import { DIA_ARMORER } from './DIA_ARMORER'
import { DIA_TROPHER } from './DIA_TROPHER'
import { DIA_ALCHEMIST } from './DIA_ALCHEMIST'
import { DIA_SMITH } from './DIA_SMITH'
import { DIA_TRADER } from './DIA_TRADER'
import { DIA_ISOLDE } from './DIA_ISOLDE'
import { DIA_HAYNOLD } from './DIA_HAYNOLD'
import { DIA_BARRACKS_OFFICER } from './DIA_BARRACKS_OFFICER'
import { DIA_VYLAN } from './DIA_VYLAN'
import { DIA_SERPENTIS } from './DIA_SERPENTIS'
import { DIA_ZYRON } from './DIA_ZYRON'
import { DIA_AETHERIS } from './DIA_AETHERIS'
import { DIA_FONTRADIS } from './DIA_FONTRADIS'
import { DIA_RYKAR } from './DIA_RYKAR'
import { DIA_KING } from './DIA_KING'
import { DIA_QUEEN } from './DIA_QUEEN'
import { DIA_PRINCESS } from './DIA_PRINCESS'
import { DIA_TOWN_GUARD } from './DIA_TOWN_GUARD'
import { DIA_HOSTAGE } from './DIA_HOSTAGE'
import { DIA_SAMSON } from './DIA_SAMSON'
import { DIA_CARLSON } from './DIA_CARLSON'
import { DIA_COMPANIONS } from './DIA_COMPANIONS'

// Translation tables (parallel scripts) — a bare side-effect import registers
// each locale's `{ ID: text }` map with the dialogue translation registry. Add a
// `DIA_<NPC>.<locale>.ts` file and import it here; text + voice-over then switch
// with the UI language. `pnpm dia:translate <locale>` emits the ID stubs.
//
// FIRST: the machine (Argos) German fallback from `voice-over:generate` — every
// hand-authored `DIA_*.de` below merges AFTER it, so a human translation always
// overrides the machine one for the same id.
import './auto-de.generated'
// consolidated German for every inline-`text` MENU LABEL (topics + choices)
// across all NPCs — see menuLabels.de.ts
import './menuLabels.de'
import './DIA_GUILDMASTER.de'
import './DIA_HAYNOLD.de'
import './DIA_KING.de'
import './DIA_QUEEN.de'
import './DIA_PRINCESS.de'
import './DIA_TOWN_GUARD.de'
import './DIA_HOSTAGE.de'
import './DIA_SAMSON.de'
import './DIA_CARLSON.de'
import './DIA_ARMORER.de'
// the full-coverage retro-fit: hand-authored German for every remaining NPC
// (each overrides its machine auto-de lines) + the shared teach/apprentice text
import './DIA_THEODOR.de'
import './DIA_LEONIRAS.de'
import './DIA_KONSTANTIN.de'
import './DIA_TROPHER.de'
import './DIA_ALCHEMIST.de'
import './DIA_SMITH.de'
import './DIA_TRADER.de'
import './DIA_ISOLDE.de'
import './DIA_BARRACKS_OFFICER.de'
import './DIA_VYLAN.de'
import './DIA_SERPENTIS.de'
import './DIA_ZYRON.de'
import './DIA_AETHERIS.de'
import './DIA_FONTRADIS.de'
import './DIA_RYKAR.de'
import './trophyTeachShared.de'
import './apprenticeShared.de'
import './DIA_COMPANIONS.de'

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
  // Tropher — the guild's trophy master: teaches every trophy-taking skill
  // (also taught by the Armourer) plus lockpicking & pickpocket
  ...DIA_TROPHER,
  // Alchemist Vera — merchant AND trainer: teaches the alchemy brews for LP
  ...DIA_ALCHEMIST,
  // Smith Gorlan — merchant AND the smithing apprenticeship master (proving
  // fetch, weapon-proficiency perk, forged-weapon buyback)
  ...DIA_SMITH,
  // Bartok — the general-goods trader AND the trading apprenticeship master
  // (proving: earn-and-show 250 gold; 50% self-sourced sell rate once served)
  ...DIA_TRADER,
  // Isolde — the goldsmith: merchant, jealous trainer of two masterwork jewelry
  // recipes, AND the jeweller apprenticeship master (proving: three gold ore)
  ...DIA_ISOLDE,
  // Haynold — the mage-tower scribe: merchant AND trainer, teaches scroll-writing
  ...DIA_HAYNOLD,
  // the five rune-magic teachers — each teaches his element's runecraft recipes AND the magic circles
  ...DIA_VYLAN,
  ...DIA_SERPENTIS,
  ...DIA_ZYRON,
  ...DIA_AETHERIS,
  ...DIA_FONTRADIS,
  // Rykar — the tower's spell-shaper: teaches the experimental `spellcraft`
  // talent (his teaching topics gate on VITE_OBLIVION_SPELL_CREATION)
  ...DIA_RYKAR,
  // the officer of the watch — the raised-arms fine is settled in conversation
  ...DIA_BARRACKS_OFFICER,
  // the ROYAL FAMILY at the castle gate on the rich plateau — the King's
  // Proving (incl. the night-writ info hosted on `town-mayor`), the Queen's
  // Favour, and the Heir's Gauntlet
  ...DIA_KING,
  ...DIA_QUEEN,
  ...DIA_PRINCESS,
  // every town guard shares this one conversation (opened with npcId 'town-guard')
  ...DIA_TOWN_GUARD,
  // the floor-3 caged hostage (registered again by DungeonScene, which doesn't
  // load this town list); here so the VO tooling + i18n discover her lines
  ...DIA_HOSTAGE,
  // the PROLOGUE pair — Samson's deck conversation on the intro ship, and
  // Carlson the harbour hand who receives the player at the dock
  ...DIA_SAMSON,
  ...DIA_CARLSON,
  // the five recruitable adventurers on the guild mezzanine (party system)
  ...DIA_COMPANIONS
]
