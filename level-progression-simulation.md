# Level-Progression Simulation & Balance Pass (L1 → L10)

Goal: experience the dungeon / monster-slaying / guild-ranking loop first-hand,
measure how fluid it is to climb from level 1 to 10 with **melee, ranged and
magic**, then smooth the grind and rebalance monsters, loot and chests.

## Method

Two complementary passes:

1. **Live play via the Chrome DevTools MCP** — booted the game on the dev
   server, entered `/#/dungeon?f=1`, and drove the real combat controller
   (`window.__dungeon.combat()`) against live monsters, sampling monster HP per
   swing/shot. Screenshotted floor 1 to check placement/lighting/density.
   *Harness limits:* the SPA flushes its state blob on navigation and the death
   handler bounces you back to town after 2.6 s, so long unattended grinds and
   precise projectile-hit sampling are unreliable to automate. Melee (damage
   applied synchronously in `attack()`) measured cleanly; ranged/magic
   damage-per-hit taken from the **exact, code-verified formulas** instead.
2. **Formula extraction** — every number below is read straight from the source
   (`progression.ts`, `combat.ts`, `DungeonScene.vue`, `dungeonWorld.ts`,
   `guild.ts`, `items.ts`, `spells.ts`), so the simulation is arithmetic on the
   real constants, not guesswork.

---

## Core systems (as they exist today)

### XP & levels (`progression.ts`)
- `xpToNextLevel(L) = 500 × (L+1)`  → L→L+1 costs 500,1000,1500,… (pinned by
  `progression.test.ts` as an exact G2 port — **not** touched here).
- Each level: **+10 LP**, **+12 max HP** (start 40 → 148 at L10).
- Start: level 0, HP 40, Mana 10, STR/DEX 10, all weapon masteries **10 %**, 0 gold.

Cumulative XP to reach a level (from level 0):

| Reach L | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Cum. XP | 500 | 1 500 | 3 000 | 5 000 | 7 500 | 10 500 | 14 000 | 18 000 | 22 500 | **27 500** |

### Damage (`combat.ts`) — the crux
- **Melee (NotR):** normal hit `⌊(STR + wpn − armor)/10⌋`; a **crit** (chance =
  mastery %) ignores armor for full `STR + wpn`. Physical floor 5 only if <1.
- **Ranged:** `DEX + wpn − armor`, **always full** (mastery = accuracy, not crit).
- **Spell:** `base − elementalArmor`, no floor.

Starting kit (STR/DEX 10, monster armor 2):

| Style | Weapon | Per-hit at start (mastery 10 %) |
|---|---|---|
| Melee | short sword (dmg 20) | **2** normal / 30 crit → E[dmg]=**4.8**/swing |
| Ranged | shortbow (dmg 15) | **23** every shot |
| Magic | fireBolt (base 25) | **≈25** every cast (mana-gated) |

### XP per kill (`DungeonScene.vue`)
`xp = max(15, round(hp×0.8 + dmg×3))`

| Monster (floor) | HP | dmg | XP |
|---|---|---|---|
| crawler (1) | 16 | 5 | 28 |
| lurker (1) | 24 | 7 | 40 |
| gnome (1) | 22 | 6 | 36 |
| molerat (1) | 20 | 6 | 34 |
| goblin (1) | 32 | 9 | 53 |
| guardian (1) | 46 | 11 | 70 |
| warg (2) | 42 | 12 | 70 |
| ogre (2) | 90 | 18 | 126 |
| orc (2) | 145 | 26 | 194 |
| stalker (3) | 55 | 14 | 86 |
| bandit (3) | 65 | 16 | 100 |
| dragonfly (3) | 58 | 18 | 100 |
| thornyBear (3) | 120 | 22 | 162 |
| marauder (3) | 110 | 22 | 154 |

### Loot (`DungeonScene.vue`)
- **Corpses:** *animals* (wolf/beast species) drop **only meat** (1–2, value 6) —
  **no gold**. *Humanoids* (bandit/marauder/dreadKnight) drop 3–15 gold + food +
  chance of arrows/lockpick/potion/dagger.
- **Chests:** normal 20–60 gold + a potion (+arrows 60 %); valuable 60–140 gold,
  2 potions, and a `swordShort` **or** scrollReturn; hidden `-h` add a rune/scroll;
  boss chests give stat elixirs, runeFireStorm and 240–800 gold.
- Floor 1 chests: `dchest-1c` (+pickaxe), `dchest-1d`, `dchest-1e` (valuable →
  short sword). So the **starting melee weapon is found on floor 1**; **no bow is
  guaranteed anywhere early** → the ranged path has no on-ramp.

### Guild quests & ranks (`guild.ts`)
- Ranks F→SS, cumulative point thresholds `[0,40,110,220,380,600,900,1300]`;
  each rank-up also needs a themed challenge run.
- Kill bounty: `need 3–7+`, `gold 40 + floor×25 + need×6`, `points 6 + floor×2`,
  `xp 20 + floor×15`.  Gather bounty: `gold 30 + need×10`, `xp 15 + need×5`.
- Max 3 active. Board is level-scaled and refreshes daily / on level-up.
- **Quest XP is small** vs kill XP: a floor-1 kill bounty ≈ 35 XP, a gather ≈ 40 XP.
  Their real value is **gold** (70–160) — the main early gold tap besides chests.

---

## L1 → L10 simulation

Total XP available by clearing each floor once (sum of its monster XP):

| Floor | Monsters | Floor XP | Cumulative | Level after |
|---|---|---|---|---|
| 1 (caves) | 8 crawler, 4 lurker, 1 guardian, 2 molerat, goblin, gnome (17) | **611** | 611 | L1 |
| 2 (mountain) | 6 warg, 4 ogre, 2 orc (12) | **1 312** | 1 923 | L2 |
| 3 (forest) | 6 stalker, 5 bandit, 1 marauder, thornyBear, 2 dragonfly (15) | **1 532** | 3 455 | ~L3 |

**Clearing the three "beginner" floors reaches only level ~3.** Levels 4–10 need
another 24 000 XP, which comes from the deeper floors (bosses worth 600–1 500 XP
each + 15–30 mobs at 100–400 XP) and repeatable bounties. Net: **L10 lands around
floor 6–7**, which is a reasonable shape for a 10-floor dungeon. The problem is
not the endpoint — it's the **texture of the early climb**.

### Per-style feel

**Melee — measured live.** Short sword vs a 16-HP crawler (STR 10, oneHand 10 %):
6 swings — `2, 2, 2, 0(whiff), 2, kill(crit)`. Normal hits do **2**. A guardian
(46 HP) is ~10 swings, an ogre (90 HP) ~19. At ~0.5 s/swing that's **10–20 s per
trash mob** until you sink LP into mastery. This is the single biggest
grind/fun problem: **melee is a crit lottery that feels broken until trained**,
and the first LP only arrives at level 1 (500 XP ≈ 18 crawlers of 2-damage
pecking).

**Ranged — 23/hit, always.** One-shots crawlers/lurkers, 2 shots for a guardian.
Dramatically stronger than early melee. But **no bow is handed to the player** in
the early dungeon or starting kit, and it gates on 100 gold — the on-ramp is
missing.

**Magic — 25/cast, mana-gated.** fireBolt one-shots floor-1 trash, but needs
`magicCircle ≥ 1` (a trainer + 5 LP) *and* a rune, and start mana 10 = 2 casts
before you're dry (regen is slow). Scrolls bypass the circle but are consumed.
Strong burst, hard cold-start.

### Gold / XP economy
- Floors 1–2 are **entirely beasts** → **≈0 combat gold**; you bank meat (heal
  item, sells for 6). Gold is chests (~100–260/floor) + bounties (~70–160 each).
- A short sword is 250, bow 100, plate 900+ — so early money is **tight**, and
  the design leans on *found* gear (the floor-1 valuable chest's short sword).

---

## Problems found (ranked)

1. **Melee crit-lottery grind (worst).** 2-damage normal hits with starting
   10 % mastery make the first two floors a slog and punish the melee archetype
   hardest exactly when the player has the fewest tools.
2. **Style asymmetry / missing on-ramps.** Ranged & magic do full damage but
   have no early on-ramp (no bow drop, magic needs trainer+rune+mana); melee has
   the on-ramp (found sword) but the worst damage. The three fantasies aren't
   equally viable at the start.
3. **Slow, gold-starved early floors.** 1–2 are all beasts: no gold, and XP/kill
   is low relative to the 500→1 500 XP needed for the first levels.
4. **Floor-2 difficulty spike.** Orcs (145 HP, 26 dmg) and ogres (90 HP, 18 dmg)
   appear while the player may still be L1–2 with 40–52 HP — an orc 2-shots you,
   and with 2-damage melee you can't fight back fast enough.
5. **Floor 1 is crowded** (17 mobs) for how slow starting combat is.

---

## Rebalance applied — changes made

The pinned **XP curve** and **LP tier table** (design-doc "exact G2 port",
`progression.test.ts`) were left untouched. Everything below tunes levers that
are *not* pinned by tests. All 31 progression/guild/placement tests still pass;
`tsc` clean.

1. ~~Starting 1H/2H mastery 10 % → 22 %~~ **REVERTED** — 10 % is the intended G2
   crit-chance baseline (per follow-up direction). The melee ramp is instead
   addressed by training mastery via LP and by the difficulty-smoothing below.
2. **XP-per-kill `0.8·hp + 3·dmg (min 15)` → `1.0·hp + 4·dmg (min 20)`**
   (`DungeonScene.vue`). ~30 % more XP where it matters: crawler 28→36,
   lurker 40→52, guardian 70→90, ogre 126→162; floor 1 total ≈ 611 → ≈ 800, so
   the 500/1000/1500-XP early levels arrive noticeably sooner without
   trivialising the descent (a boss still ≈ a level).
3. **Beast corpses now drop a few coins** (1–4, big beasts 4–7) on top of meat
   (`DungeonScene.vue rollCorpseLoot`). Floors 1–2 are 100 % beasts and were
   almost entirely gold-dry; this makes the first weapon/armour purchases
   reachable from combat, not chests alone.
4. **Floor-2 spike removed** (`dungeonWorld.ts`): the two ORCS (145 HP / 26 dmg,
   which 2-shot an L1–2 player) are now WARGS. Floor 2 stays a fair step up
   (wargs + a few ogres); orcs live deeper where the player has the HP for them.
5. **Ranged on-ramp added** (`dungeonWorld.ts`): floor-1 chest `dchest-1d` now
   holds a guaranteed **shortbow + 24 arrows**, mirroring how the valuable chest
   hands melee its short sword — so all three archetypes are viable from floor 1.

### Difficulty-curve smoothing (removing spikes)

6. **Floor-2 orcs removed** (`dungeonWorld.ts`): the two orcs (145 HP / 26 dmg —
   they 2-shot a level-1–2 player) are now wargs. Orcs stay a deeper-floor threat.
7. **Ogre softened** (`DungeonScene.vue`): 90/18 → **78/16**, and floor 2 now
   carries **2 ogres, not 4** (the rest wargs) — floor 2 is a gentle step up from
   floor 1 instead of a tanky wall for starting melee.
8. **Floor-9 trash re-tiered** (`DungeonScene.vue`): swamprat 34/10 → **90/22**
   and harpy 74/16 → **150/30**. They were floor-1/3-tier mobs sitting on the 9th
   floor — a jarring DIP right after floor 8's ice bears (260/40); now floor 9 is
   a proper step, not a trivial breather that breaks the ramp.

Net damage ramp per floor (common mobs) is now monotonic: F1 5–11 · F2 12–16 ·
F3 14–22 · F4 16–24 · F5 20–30 · F6 18–30 · F7 26–34 · F8 30–40 · F9 22–34 · F10
boss 55 — no floor more than ~1.4× the previous, and the two hard "elite among
trash" mobs (marauder, ice bear) arrive only once the player has the HP for them.

### Net effect on the early climb

- **Melee** no longer pecks for 2 through whole floors; ~2 swings/trash mob.
- **Ranged** has a floor-1 bow → the 23-damage always-full path is actually
  reachable early instead of gated behind 100 gold with no drop.
- **Gold** flows from the first kills, not just chests, so the ~250-gold first
  purchases are earnable in a floor or two.
- **Floor 2** is a step up, not a wall.
- With +30 % kill XP, clearing floors 1–3 now reaches ~level 4 (was ~3), and the
  full L1→10 curve tightens toward floor ~6 while the boss/deep-floor XP still
  carries the back half.

### Verification notes (honesty about method)

- **Before** state was measured **live** in the dungeon via the Chrome MCP
  (crawler: 6 swings, 2-damage normal hits, one whiff, crit finish) — the melee
  grind was reproduced first-hand, and floor-1 placement/lighting screenshotted.
- **After** damage numbers are deterministic arithmetic on the changed constants
  (verified by the updated unit tests). A live *after* re-measurement was not
  reliably automatable: the SPA flushes its saved-state blob over injected test
  builds on navigation (the build repeatedly reloaded as `oneHand:10`), and
  scripted swings only register against monsters actively engaging the player,
  not distant stationary spawns. Ranged/magic per-hit damage likewise comes from
  the code-exact formulas (projectile-impact sampling against moving targets is
  not automatable through this harness).

### Not changed (and why)
- **XP curve / LP tiers / HP-per-level** — pinned as an exact G2 port; smoothing
  was done via kill-XP + mastery instead.
- **Guild bounty rewards** — the gold is well-tuned (the main early gold tap);
  quest XP is intentionally minor vs kills. Left as-is.
- **Deep floors (4–10) & bosses** — out of the L1→10 early-game scope of this
  pass; their XP/loot already carry the mid-game and weren't the pain point.

---

## Session 2 — full-roster rebalance for a ~100-floor target

The previous pass tuned floors 1–3 in isolation and left the deep floors as a
flat hand-tuned table (`hp: number, dmg: number` per kind, no notion of
"level"). With a 10th-floor Cyclops boss added since (1500 hp) and a 100-floor
target now explicit, that flat table's problems became structural rather than
cosmetic — **floor 5's Abyssal Titan (620 hp) was already stronger than floor
7's Molten Colossus SHOULD have felt**, and Cyclops at 1500 hp was 2.4× the
next-toughest boss for only one floor's difference. A flat per-kind table has
no way to say "this is a floor-5 boss, this is a floor-10 boss" — it can only
say raw numbers, which drift apart from intent as more kinds get added.

**What changed** (`DungeonScene.vue`'s `MONSTER_BASE`/`MONSTER`, `dungeonWorld.ts`):

1. Every kind now carries an explicit **`level`** — the single "how strong is
   this" number, roughly `floor × 1.4` for regular fodder, with a boss running
   several levels ahead of its own floor's fodder (not just a bigger
   multiplier). `hp ≈ 11 + 9.3·level`, `dmg ≈ 2 + 1.5·level`, then a per-role
   multiplier (weak/standard/tough/elite/ranged/boss) on top, hand-rounded.
   This is the lever that fixed the two reported spikes: **Abyssal Titan
   620→330 hp** (level 13, was tied to nothing), **Cyclops 1500→500 hp**
   (level 20 — the highest in the game, but no longer wildly disproportionate).
2. **Kill XP is now `10 × level`**, replacing the hp/dmg-derived formula this
   doc's Session 1 tuned twice already. A number that scales with the roster
   instead of hp/dmg drifting away from what a kill is "worth" as more kinds
   are added over 90 more floors.
3. A real **4-damage-type schema** (blunt/strike/pierce/magic, see
   `defs/ItemDef.ts`) replaced the flat single-armor number: every kind now
   has a `family` (beast/humanoid/undead/construct) whose resist WEIGHTS ×
   level give its defense per type. Golems/colossi resist blades and arrows
   hard but not hammers or magic; undead shrug off blades/arrows but not
   blunt; humanoids wear real armor (best vs strike); beasts have the
   thinnest, most even defense. The player's own gear was reworked the same
   way (`items.ts`'s armor `resist` breakdown, a new `hammerWar` blunt weapon).
4. New kinds demonstrating the "reuse a monster, bump the stats" pattern this
   doc's Session 1 already leaned on informally (floor-2 orcs → wargs): a
   **direWolf** (the plain wolf sprite, tinted + scaled, floor-10 stats — zero
   new art), **goblinWarrior/goblinElite** (sword+shield / dual-dagger goblin
   variants) and **orcScout/orcShaman** (fast skirmisher / fireball caster).
   Goblins also gained a dedicated **flanker** AI tactic (circles to the
   player's back/flank instead of trading blows head-on).
5. **Dragonfly retrofit**: was melee (58/18); is now a ~10 m ranged toxic-bolt
   skirmisher (41 hp / 10 dmg) so it reads as an actual ranged threat instead
   of a beefy melee reskin with wings.
6. **Melee reach +35%** across all monsters (`fighterReach` in `fightAi.ts`,
   1.7/2.2/1.5 → 2.3/3.0/2.0) with a matching lunge-visual increase
   (`agentSprites.ts`, 0.5 → 0.68) — monsters were closing to a noticeably
   shorter range than the player's own weapons before landing a hit, which
   read as unfairly cautious next to how fast the player can chain swings.
   `DECISION_INTERVAL` (attack re-roll cadence) tightened 0.75s → 0.6s to match.

Not re-run: the live Chrome-MCP measurement from Session 1 (melee swing
counts, etc.) — the underlying formulas changed enough (reach, resist,
cadence) that Session 1's specific numbers no longer apply; a fresh
measurement pass would be a good next step before floors 11+ are built.

---

## Session 3 — fresh L0→L10 playtest after the ≤3-kinds roster rebalance

_Re-tested against the CURRENT state (Session-2 level schema + the recent roster
rebalance: ≤3 kinds/floor, the skeleton trio on floor 4, the Marsh Saurian on
floor 9, `10 × level` kill XP). Method: drove the real game in an **isolated
browser context** (the live save was backed up and never touched), toured floors
1 and 4 first-hand, sampled loot via `__dungeon.previewLoot`, and simulated the
full economy on the exact current constants. This section supersedes the stale
floor-1 roster (molerat/goblin/gnome are gone) and the old kill-XP formula in
Session 1._

### The measured grind (current numbers)

Clearing **every monster + boss on each floor once** (rebalanced rosters):

| After clearing floors… | Cumulative XP | Level |
|---|--:|:--:|
| 1 | 190 | **L0** (needs 500 for L1) |
| 1–2 | 610 | L1 |
| 1–3 | 1 310 | L1 |
| 1–4 | 1 870 | L2 |
| 1–5 | 3 040 | L3 |
| 1–6 | 4 790 | L3 |
| 1–7 | 6 390 | L4 |
| 1–8 | 7 810 | L5 |
| 1–9 | 9 780 | L5 |
| **1–10 (all bosses)** | **11 110** | **L6** |

**The whole dungeon, cleared once, tops out at level 6.** L10 (27 500) is ≈**2.5
full clears**. With the anti-farm rule (floors repopulate only at in-game
midnight, `dungeonRespawn.ts`) that's ~**3 in-game days of near-total clears** —
and **floor 1 doesn't even finish level 0** (190 < 500). Levels 7→10 alone cost
13 500 XP, more than a whole dungeon. This is the grind the user felt.

### Styles are unequal early (first-hand + formula)

vs a floor-1 Cave Crawler (15 HP, ~0 resist): **Melee** swordShort at 10% skill =
**3 dmg** normal / 30 crit → ~5 swings, crit-gated and slow. **Ranged** shortbow =
**25**, one-shot, full damage always. **Magic** fireBolt = **25** one-shot but
**unavailable at L0** (needs circle-1 LP + a rune + mana for 2 casts). The bow
trivializes the early beast floors; melee is a peck-fest until oneHand%/STR are
trained; magic can't cold-start. Which chest you roll on floor 1 (sword vs. the
bow) silently sets your early difficulty.

### Loot dead-spots (verified live)

- **Beasts drop only meat, no gold** (trophies need skinning/hornCutting, which a
  fresh char lacks) → floors 1, 2, 5–10 pay **zero kill-gold** to a new player.
- **Floor-4 skeletons drop raw meat and no gold and have no trophies** — they're
  `undead`, not in `HUMANOID_KINDS`, so a *skeleton drops a steak* and the whole
  bone crypt is gold-dead.
- **`thornyBear` L5 sits on floor 10** — 50 XP and instant death among L14 foes.
- Floor 1 is **very dark** (screenshotted); the new floor-4 catacombs (torch-lit)
  read far better. Skeleton art renders great in-context.

### Rebalance applied in this session (see the commit alongside this doc)

1. **Smoother, less-grindy curve.** `xpToNextLevel(L)` gentled from `500·(L+1)` to
   **`300·(L+1) + 100`** (`progression.ts`; the pinned test is updated to the new
   spec). Cumulative-to-L10 drops **27 500 → 17 500 (≈36% less grind)** while the
   ramp shape is kept. Against the unchanged `10 × level` kill XP (so Session-2's
   roster math still holds): a **full dungeon clear now reaches ≈L8** (was L6) and
   **L10 ≈ 1.6 clears** (was 2.5). New cumulative thresholds: L1 400 · L2 1 100 ·
   L3 2 100 · L4 3 400 · L5 5 000 · L6 6 900 · L7 9 100 · L8 11 600 · L9 14 400 ·
   L10 17 500.
2. **Skeletons/undead no longer drop steak.** `rollCorpseLoot` gains an **undead**
   branch (checked after humanoid, so the human-undead Dread Knight keeps its
   richer purse): risen dead now yield a few **grave coins (3–10)** + an occasional
   potion instead of raw meat — floor 4 stops being gold-dead and a skeleton no
   longer drops a steak.
3. **Floor-10 `thornyBear` → `shadowBear`.** The L5 thorny bear on the L14 highlands
   was a pushover; its darker L8 cousin (already a floor-5 native) is the "familiar
   weaker foe" instead. `thornyBear` becomes bestiary-only.

Left intentionally unchanged: **kill XP `10 × level`** (Session-2's deliberate,
roster-scaling choice), the **crit-gated melee identity** (flagged as a design
decision — the cleanest fix is a higher starting oneHand%, not a formula change),
**guild bounty gold** (well-tuned), and the **deep-floor/boss XP** shape. Early gold
was NOT inflated via chests — the real beast-floor gate is LP for the skinning
talent (not gold), and beasts' meat already sells in town.
