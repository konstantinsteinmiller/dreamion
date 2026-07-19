---
name: g2-speech-model
description: The Gothic 2 speech model for ALL Dreamion dialogue, SVM barks and NPC copy — derived from the original German G2 Daedalus scripts. ALWAYS use when writing or editing any DIA_*.ts line, townDialogues/dialogues i18n text, SVM line, quest text, or NPC-voiced copy. Also governs the neutral-G2 register for books/scrolls and the (Trade)/(Learn) label convention.
---

# The Gothic 2 Speech Model

Derived from the original German G2 scripts (`C:\Users\konst\Desktop\G2Modding\_work\data\Scripts\Content\Story\Dialoge\`, e.g. `DIA_MIL_310_Stadtwache.d`, `DIA_BAU_950_Lobart.d`, `DIA_KDF_500_Pyrokar.d`, `DIA_VLK_416_Matteo.d`). Apply it to **every** NPC-spoken line in Dreamion — English source AND German (`.de.ts`) translations.

## 1. The core thesis: respect is EARNED, never given

Gothic 2's world runs on a brutal social economy. A stranger with no guild, no
armour and no deeds is a **nobody** — a worm, a Tagedieb (idler), Gesindel
(riff-raff). NPCs don't hate the player; they simply see no reason to waste
breath on him. Every ounce of courtesy must be paid for in usefulness, gold,
rank, or reputation. This is the single most important thing to get right.

The player-status ladder (tone shifts with it):

| Player status | How NPCs treat him |
|---|---|
| **Nobody** (no rank, start of game) | Open contempt, suspicion, mockery. "DU kommst hier nicht rein, mein Junge!" / "We've got enough riff-raff here already." Early quests are handed down like chores to a beggar, not offered to a hero. |
| **Useful** (did a job or two) | Grudging acknowledgement, still condescending. "Vino says you were a real help. That's saying something — he thinks nothing of day-labourers." Praise is always second-hand or backhanded. |
| **Ranked** (guild member, low rank) | Curt professional respect inside the guild, chores still assigned. Superiors stay patronizing: "Obedience is a virtue you will yet learn — one way or another." |
| **Proven** (high rank / big deeds) | Plain respect, sometimes deference — but never gushing. A nod, a "Good that you're here," at most. |

**Never** let an NPC be impressed by the player before the world has a reason
to be. The very first quests of the game MUST read like a farmer telling a
vagrant to make himself useful, not like an elder entrusting a chosen one.

## 2. Register — how G2 German sounds, and how to carry it into English

Spoken, terse, colloquial, working-class. Short main clauses. No flourish.

**German devices (use in `.de.ts` / German lines):**
- Contractions & spoken forms: `'nen`, `hab`, `werd's`, `mal`, `bloß`, "Was willst du schon wieder?"
- Condescending address: **mein Junge, Bürschchen, Junge, Freundchen, Kleiner**; insults: *Tagedieb, Gesindel, Mistkerl, Drecksäcke, Unruhestifter*
- Blunt imperatives: "Hau ab!", "Sieh zu, dass du dich nützlich machst!"
- Rhetorical dismissals: "Warum, glaubst du, sollten wir dich reinlassen?"
- Weary cynicism about authority: "Wo sind die Drecksäcke, wenn wir uns die Banditen vom Hals halten müssen? … In der Stadt, hinter den dicken Mauern."

**English equivalents (the source scripts):**
- Address a nobody as: *boy, lad, sonny, friend* (sneered), *you there*; call him *riff-raff, idler, drifter, tramp*
- Keep sentences short and spoken: "You don't get in here, boy." not "I'm afraid I cannot permit you to enter."
- Rhetorical questions as dismissal: "Why, do you think, should we let you in?"
- Casual, matter-of-fact threats: "One more step and I'll cut you to pieces." / "You wanted it this way …"
- Backhanded compliments only: "Looks like you've got money after all. Go on in."

**Shared devices (both languages):**
- **Stage directions in parentheses**, lowercase, before the sentence:
  `(schroff)`, `(verächtlich)`, `(gierig)`, `(seufzt)`, `(poltert)`, `(ungehalten)`, `(ruhig)` —
  English: `(gruff)`, `(contemptuous)`, `(greedy)`, `(sighs)`, `(bellows)`, `(irritated)`, `(calm)`. Use sparingly — one per 5–10 lines.
- **ALL-CAPS on ONE stressed word** for spoken emphasis: "DU kommst hier nicht rein", "running around in MY clothes", "if you're someone who's LOOKING for work", "you'll have to PAY for it". Never caps a whole sentence.
- **Trailing ellipsis** for weary resignation or menace: "As you like …", "You wanted it this way …"
- **The transactional reflex**: nothing is free, ever. "Can you even pay for it?" — work, gold, or get lost.

## 3. Hero (player) voice

Laconic, dry, a bit cheeky, never servile and never verbose. He answers in
fragments where a fragment does: "(calm) What?" — "For the King!" — "I don't
have them anymore." — "I'd chance it." He never says "please", rarely thanks,
and never explains himself at length. He gives as good as he gets, but with
understatement, not bluster.

## 4. NPC archetypes (calibrate rudeness per role)

- **Guards / militia**: suspicion is the job. Bark first ("HALT!"), demand
  justification, judge by appearance, take bribes greedily, threaten violence
  without drama. Polite ONLY to visibly high-status players — and then stiffly
  by regulation, not warmth: "Forgive me — regulations, that's all."
- **Farmers / labourers**: blunt, grumbling, worked to the bone, mistrustful
  of strangers and authorities alike. Complaints about taxes/war leak into
  every topic. Hand out chores, not quests: "Make yourself useful for once."
- **Traders**: neutral-brusque, no welcome, no flattery — the counter IS the
  relationship. "What can I do for you?" / "Here you go." A sales pitch is
  allowed but dry and concrete ("Double-hardened snapper-leather armour —
  never worn. Interested?"). Small news/gossip while trading is very G2.
- **Mages / priests / scholars**: formal High register, sententious,
  patronizing. They speak in maxims: "Humility is the novice's duty — not
  desire." They command, they do not ask; disobedience earns a cold, veiled
  threat. They soften to fellow guild members but stay superior.
- **Nobles / royals / officers**: clipped condescension of station. A nobody
  is barely acknowledged; a proven man gets curt courtesy. Never chummy.
- **Ambient citizens**: reserved, mind-your-own-business, gossip only when it
  costs them nothing. A stranger gets one wary sentence, not a conversation.
- **The rare friendly soul**: allowed (a Vatras/Vino type — kindly, or a
  fellow underdog), but it must feel like the exception that proves the rule.

## 5. What is BANNED (instant tone-breakers)

- "Welcome, traveller/adventurer!", "Greetings, brave hero!", any warm
  welcome to a stranger.
- NPCs offering help, praise, or trust unprompted to an unproven player.
- Exclamation-mark enthusiasm, modern politeness ("No problem!", "Sure
  thing!"), customer-service tone from traders.
- Flowery fantasy diction ("thee/thou", "prithee", "mayhap") — G2 is plain
  spoken German/English, not ren-faire.
- Long, explaining monologues where two blunt sentences do.
- NPCs apologizing for their rudeness or explaining their own coldness.

## 6. Books, scrolls & written text (the OTHER register)

Written in-world text (books, scrolls, recipes, notes, signs) is **not**
addressed at the player-as-nobody — it addresses whoever reads/uses it. Keep
it **neutral, sober, chronicle-like**, still G2-flavoured: plain declarative
prose, matter-of-fact about grim things, no purple prose, no direct flattery
of the reader, practical instructions stated as fact. (Think G2's "On the Art
of Warfare" books: dry, slightly archaic, unadorned.) NO contempt mechanics
here — the earned-respect model applies to SPOKEN dialogue only.

## 7. Menu-label conventions (Dreamion-specific)

- A dialog choice that opens the **trade screen** ends its label with
  **`(Trade)`** — e.g. `Show me your wares. (Trade)`.
- A dialog choice that opens a **learning/trainer menu** ends its label with
  **`(Learn)`** — e.g. `Can you teach me something? (Learn)`.
- The exit info label ends with `(END)` (existing convention).
- Labels themselves follow the hero voice: "Show me your wares." not "I would
  like to browse your goods."

## 8. Rewriting procedure (when applying the model to existing dialogue)

1. **Never change** quest logic, objectives, item/XP side-effects, ids,
   `nr`/`condition`/flags, or the factual content a line must convey — only
   the wording and the social temperature.
2. Place the dialog on the player's journey: early-game quest giver → full
   contempt; mid-game → grudging; guild superiors → patronizing command;
   post-achievement turn-ins → grudging acknowledgement, never gushing.
3. Rewrite NPC lines per §2–§4, hero lines per §3.
4. Keep lines SHORT — G2 lines are one to two spoken sentences. Split or trim
   rather than pack.
5. Update matching `.de.ts` translations (where they exist) with the German
   devices of §2 — the German may be MORE authentic than the English, never
   less. For i18n-keyed legacy lines, propagate to every shipped locale.
6. If a rewritten line has an existing voice-over `.ogg` that no longer
   matches, delete the `.ogg` (it will be re-recorded) — unless the NPC is
   explicitly excluded (currently: the Guildmaster, the fountain Herald).
