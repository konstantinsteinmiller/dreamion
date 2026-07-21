# Dialogue & Voice-over System

A Gothic 2–style conversation system for Dreamion: hand-authored `C_INFO`
dialogs with **important** greetings, **permanent** topics, sub-choices,
quest side-effects, `StopProcessInfo`, ambient **SVM** monologs — and
**drag-and-drop per-line voice-over**. Record an `.ogg`, name it after the
dialog line, drop it in a folder, and it plays. No code, no manifest.

---

## 1. Quick start — add a talking NPC

1. Create `src/game/data/dialogs/DIA_<NPC>.ts` and export a `DialogueDef[]`:

   ```ts
   import type { DialogueDef } from '../../defs/DialogueDef'

   const npcId = 'blacksmith'          // = the speech sub-folder

   export const DIA_BLACKSMITH: DialogueDef[] = [
     { id: 'DIA_BLACKSMITH_HELLO', npcId, nr: 1, important: true,
       text: 'Greetings, smith.',
       run: (d) => {
         d.npc ('DIA_BLACKSMITH_HELLO_01', 'The forge is hot. What do you need?')
         d.hero('DIA_BLACKSMITH_HELLO_02', 'Just looking around.')
       } },
     { id: 'DIA_BLACKSMITH_EXIT', npcId, nr: 999, permanent: true,
       text: 'Farewell. (END)', run: (d) => d.end() }
   ]
   ```

2. Register it in `src/game/data/dialogs/index.ts`:

   ```ts
   import { DIA_BLACKSMITH } from './DIA_BLACKSMITH'
   export const NPC_DIALOGS: DialogueDef[] = [ ...DIA_GUILDMASTER, ...DIA_BLACKSMITH ]
   ```

3. Point an NPC at it — give the world spot `dialogue: 'blacksmith'` (the id
   must equal `npcId`). `WorldScene.vue` already registers `NPC_DIALOGS`.

That's it — talk to the NPC and the conversation runs. To voice it, see §4.

> **Worked example:** `DIA_GUILDMASTER.ts` (Guildmaster Aldwin, upstairs in the
> Adventurers Guild) exercises every feature below. Talk to him in town.

---

## 2. The `C_INFO` model (a dialog "info")

Each entry in the array is one info (a `DialogueDef`):

| field          | meaning (Gothic `C_INFO`)                                             |
|----------------|-----------------------------------------------------------------------|
| `id`           | unique info id (also marks the info "told")                           |
| `npcId`        | host NPC — **also the speech sub-folder**                              |
| `nr`           | sort order in the choice menu (ascending; `999` = EXIT, sinks to end) |
| `important`    | auto-runs the moment you greet the NPC, bypassing the menu (once)     |
| `permanent`    | stays selectable after it's been told (repeatable topics/trade)       |
| `trade`        | after the lines play, open the merchant screen                       |
| `text`         | inline choice label shown in the menu                                 |
| `descriptionKey`| *(legacy)* i18n choice label under `dream.<descriptionKey>`          |
| `condition(d)` | return `true` for the info to appear                                 |
| `run(d)`       | queue the spoken lines / choices / end / side-effects                |
| `onFinished(d)`| runs **after** the queued lines finish (rewards, world events)       |

**important vs permanent** (the two words people mix up):

- `important: true` → the NPC *starts talking on their own* when you approach
  (the greeting). Runs once, then drops out.
- `permanent: true` → the topic *never disappears* from the menu; you can pick
  it again and again (trade, rumours, "ask about X"). A non-permanent info is
  shown once, then it's gone (a one-time story beat / quest step).

**`d.end()` = `AI_StopProcessInfos`** — closes the entire conversation once the
current line finishes. Put it on your EXIT info (and anywhere a branch should
hang up, e.g. after handing the player off to trade or travel).

---

## 3. Authoring lines (the `run` body)

Every spoken line has a **LINE_ID** — a stable, unique name that is *also its
voice-over file name*. Two equivalent styles:

```ts
run: (d) => {
  // explicit speaker helpers (recommended)
  d.npc ('DIA_X_HELLO_01', 'An NPC line.')
  d.hero('DIA_X_HELLO_02', 'A player (hero) line.')

  // Daedalus one-liner — `>` marks the hero
  d.say('DIA_X_HELLO_03 // An NPC line, shorthand.')
  d.say('DIA_X_HELLO_04 // > A hero line, shorthand.')

  // sub-choices (Info_AddChoice): a menu shown after these lines play
  d.choice('I accept.', (a) => { 
    a.hero('DIA_X_YES', 'I accept.'); 
    a.setFlag('x_done', true)
  })
  d.choice('No thanks.', (a) => a.hero('DIA_X_NO', 'No thanks.'))

  d.end()   // optional: hang up after this info
}
```

### Side-effect API (available on `d` / the sub-choice `a`)

| call                              | effect                                             |
|-----------------------------------|----------------------------------------------------|
| `d.giveItem(id, n?)`              | add items to the inventory                          |
| `d.takeItem(id, n?)` → `bool`     | remove items (false if not enough)                  |
| `d.hasItem(id, n?)` → `bool`      | inventory check (use in `condition`)                |
| `d.grantXp(n)`                    | award XP                                            |
| `d.knowsDia(id)` → `bool`         | has an INFO id or LINE id been played/read? (`Npc_KnowsInfo`) |
| `d.setFlag(key, val)` / `getFlag` | persistent dialogue/quest flags (`g2_dialogue`)     |
| `d.trade()`                       | open the merchant screen after the lines            |
| `d.travel(floor)`                 | fast-travel to a dungeon floor (portal warden)      |
| `d.end()`                         | `StopProcessInfos`                                  |

`condition` gets the same API, so you can gate an info on flags/items/quests:

```ts
condition: (d) => d.getFlag('gm_task_active', false) && d.hasItem('frostHeart'),
```

### `knowsDia` — react to what the player has already heard

`d.knowsDia(dialogId)` returns `true` once a dialog has been played/read (Gothic's
`Npc_KnowsInfo`). It accepts an **info id** (a `DialogueDef.id`, marked known
*after* its `run` finishes) or a **spoken line id** (a LINE_ID, marked known the
moment it's shown). An info's own id reads its *prior* state inside `run`, so a
**permanent** topic can vary its lines on repeat visits:

```ts
{ id: 'DIA_RANGER_TALK', npcId: 'ranger', nr: 1, permanent: true, text: 'Talk',
  run: (d) => d.knowsDia('DIA_RANGER_TALK')
    ? d.npc('DIA_RANGER_AGAIN', 'Back again, are you?')
    : d.npc('DIA_RANGER_FIRST', 'A new face.') }
```

Or gate a whole info / choose lines on another topic being known:

```ts
condition: (d) => d.knowsDia('DIA_GUILDMASTER_HELLO'),
```

Also exported standalone for use outside a `run`: `import { knowsDia } from '@/game/systems/dialogue'`.
The known set persists in the `g2_dialogue` save blob; keep INFO ids and LINE ids
distinct (the convention already does: `DIA_X_HELLO` info vs `DIA_X_HELLO_01` lines).

### Text, translation & the LINE_ID

The subtitle text is resolved in this order:

1. a **translation-registry** entry for the LINE_ID in the active language (the
   parallel-script layer — see §3.1),
2. *(legacy)* an i18n override at `dream.dia.<LINE_ID>`,
3. the inline `text` you wrote (the English **source**),
4. *(legacy)* `dream.dia.<textKey>` for `d.say('npc', 'guild.hello1')`.

So inline authoring works out of the box **and** is fully localisable later.

### 3.1 Translations — the parallel script

The English script is the SOURCE: every line, menu topic and sub-choice is
authored **once**, inline, and carries a stable id:

| what        | stable id used for translation                                  |
|-------------|-----------------------------------------------------------------|
| spoken line | its `LINE_ID` (`voiceId`) — e.g. `DIA_GUILDMASTER_HELLO_01`      |
| menu topic  | the info's `id` — e.g. `DIA_GUILDMASTER_ABOUT`                   |
| sub-choice  | a `CHOICE_ID` — author it as `d.choice('CHOICE_ID // Label', …)` |

A translation is just a **flat `{ id: text }` map** — no `run`/`condition`/
`choice` logic is duplicated, only text. Drop a `DIA_<NPC>.<locale>.ts` next to
the English script and register it:

```ts
import { registerDialogueTranslations } from '../../systems/dialogueLang'

registerDialogueTranslations('de', {
  DIA_GUILDMASTER_ABOUT:    'Was ist das für eine Gilde?',   // menu topic
  DIA_GUILDMASTER_ABOUT_01: 'Was genau ist diese Gilde?',    // spoken line
  DIA_GUILDMASTER_TASK_YES: 'Ich nehme die Aufgabe an.',     // sub-choice
})
```

Import it once in `src/game/data/dialogs/index.ts` (a bare side-effect import).
The player switches language in the settings and **text + voice-over swap
together, live** — a missing entry falls back to the English source, and the
German voice-over just lives in `public/speech/de/<npcId>/<LINE_ID>.ogg`.

**Never hand-copy IDs.** Run

```
pnpm dia:translate           # locale de (default)   → dialogue-translation-todo.de.md
DIA_LOCALE=fr pnpm dia:translate
```

to emit a checklist + a paste-ready `registerDialogueTranslations(...)` block
containing only the still-missing IDs, pre-filled with the English text.
(Legacy `d.say('npc', 'key')` lines localise via the normal `dream.dia.*` locale
files instead, and are excluded from this stub.)

---

## 4. Voice-over — drag & drop

Each spoken line's audio lives at **either** of these (checked in this order):

```
public/speech/<locale>/<npcId>/<LINE_ID>.ogg      ← organised, per-NPC folder
public/speech/<locale>/<LINE_ID>.ogg              ← FLAT — just drop it in the locale folder
public/speech/<locale>/svm/<voiceId>/<SVM_ID>.ogg ← ambient SVM lines, per-VOICE folder
public/speech/<locale>/svm/<SVM_ID>.ogg           ← …or flat under svm/ (or the locale root)
```

> **Auto-generate placeholders (local, free TTS):** `pnpm voice-over:setup` then
> `pnpm voice-over:generate` renders every missing en/de line with a distinct
> Piper voice per character (cast in `src/game/data/voices.ts`) — see
> **`voice-over-workflow.md`**. Drop production recordings on top of the same
> paths anytime; they win and are never overwritten.

- `<locale>` follows the player's language (`en`, `de`, …), falling back to
  `en`. Record English into `public/speech/en/`.
- `<npcId>` is the info's `npcId` (e.g. `guildmaster`).
- `<LINE_ID>` is the exact line id (e.g. `DIA_GUILDMASTER_HELLO_01`).

Because LINE_IDs are globally unique, the **flat** layout
(`public/speech/en/DIA_GUILDMASTER_HELLO_01.ogg`) works just as well as the
per-NPC subfolder — the loader tries the subfolder first, then the flat path. Use
whichever you like; the `voice-over-todo.md` lists the subfolder path.

Drop the file in — the line plays the next time it fires and the subtitle
typewriter syncs to it. **A voiced line holds until its clip finishes playing**
(it never auto-advances early), then moves on. **No file?** The subtitle stays up
for the time a normally-fast reader needs (~26 chars/s) **plus ~30%**, then
advances — so text-only lines are never rushed. Ship text-only and add voices
incrementally.

Playback respects the dedicated **NPC Voice** volume slider (Settings → Audio)
and the mobile **mute**. Dialogue
and ambient (SVM) audio play on separate channels, so a monster's roar never
cuts an NPC's sentence.

### Player controls during a conversation

- **Click / Space / Enter** — skip the current line.
- **1–9** — pick a menu choice.
- **Esc** — end the conversation (`StopProcessInfos`).

---

## 5. SVM — ambient monolog lines

SVM (Gothic's "Sound Voice Module") are the one-liners NPCs and monsters bark
*outside* a conversation — greetings, aggro roars, pain, idle mutterings. They
show a small non-blocking caption and are voiced exactly like dialogue lines.

Add lines in `src/game/data/svmLines.ts`:

```ts
{ id: 'SVM_ICEGOLEM_AGGRO', text: '*the ice groans as it wakes*', category: 'monster' }
```

Play one anywhere:

```ts
import { playSvm } from '@/game/systems/svm'
playSvm('SVM_ICEGOLEM_AGGRO', { speaker: 'Ice Golem', throttleMs: 1500 })
```

Voice file: `public/speech/en/svm/SVM_ICEGOLEM_AGGRO.ogg`. Barks are
rate-limited so a pack of monsters doesn't shout in unison. Already wired: the
dungeon monster aggro FSM fires a kind-appropriate SVM the moment a beast first
notices you (ice golem / bear / wolf / generic).

---

## 6. The voice-over checklist

```
pnpm voice-over:todo
```

Regenerates **`voice-over-todo.md`** — a record-ready checklist of *every*
dialogue line and SVM line in the game:

- grouped by NPC (and an SVM section), sorted;
- each entry: `LINE_ID` · speaker (`<<NPC Name>>` or `Player`) · the exact
  text to read · the exact `.ogg` path to save to;
- a checkbox that **ticks itself off** (and strikes the line through) once the
  matching `.ogg` exists — record a file, re-run, watch the list shrink;
- a header count of recorded / remaining.

It works by *dry-running* every dialog's `run` body with a recording API (so
factory-generated and branching dialogs are covered too) and scanning
`public/speech/`. It runs under vitest only to borrow the TS + alias +
jsdom environment; it writes the file and asserts nothing about the game.

---

## 7. File map

| file                                          | role                                             |
|-----------------------------------------------|--------------------------------------------------|
| `src/game/defs/DialogueDef.ts`                | types + `DialogueApi` + line helpers             |
| `src/game/systems/dialogue.ts`                | the runner (registry, C_INFO sequencing, flags)  |
| `src/game/systems/dialogueLang.ts`            | translation registry (parallel-script `{id:text}`) |
| `src/game/systems/speech.ts`                  | voice-over loader (per-line `.ogg`, 2 channels)  |
| `src/game/systems/svm.ts` + `data/svmLines.ts`| ambient monolog runner + catalog                 |
| `src/components/game/DialogueBox.vue`         | conversation UI (typewriter, voice, choices)     |
| `src/components/game/SvmSubtitle.vue`         | ambient caption overlay                          |
| `src/game/data/dialogs/DIA_*.ts` + `index.ts` | hand-authored NPC dialogs (add yours here)       |
| `src/game/data/dialogs/DIA_*.<locale>.ts`     | per-locale translation tables (parallel scripts) |
| `src/game/data/townDialogues.ts` / `dialogues.ts` | existing town + gauntlet dialogs (legacy keys) |
| `scripts/gen-voice-over-todo.ts`              | the `voice-over-todo.md` generator               |
| `scripts/gen-dialogue-translations.ts`        | `pnpm dia:translate` translation-stub generator  |

---

## 8. Naming convention

```
DIA_<NPC>_<TOPIC>[_<NN>]     dialogue line ids   e.g. DIA_GUILDMASTER_HELLO_01
SVM_<WHAT>[_<NN>]            ambient monolog ids e.g. SVM_ICEBEAR_ROAR
```

- Upper-case, `_`-separated, **globally unique** (the engine warns on
  collisions; a duplicate would overwrite a voice file).
- The `<NPC>` part is convention; the actual speech folder is the info's
  `npcId`. Keep them aligned for sanity (`DIA_GUILDMASTER_*` → folder
  `guildmaster`).
