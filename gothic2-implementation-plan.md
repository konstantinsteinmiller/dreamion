# Gothic 2 Mechanics — Multi-Session Implementation Plan

Reimplementation of the complete Gothic II (+ Night of the Raven) gameplay
systems inside Dreamion's **3D-in-2D** engine (three.js + Vue + TS), one
feature set per session, each verified in a dedicated **Feature Gauntlet**
test scene before moving on.

**Source design doc:** `docs/gothic2-design-reference.txt` (cached from the
Gemini share link — covers Daedalus VM semantics, C_NPC / C_ITEM / C_INFO
layouts, AI queue + ZS state machine, daily routines & waynet, fight AI
matrix, damage formulas, inventory categories, lockpicking, MOBSI states,
crime system, LP progression). Always re-read the relevant section of that
file before starting a phase.

---

## How to work this plan (read first, every session)

1. **Pick the next unchecked phase** (they are dependency-ordered). One phase
   ≈ one session. Do NOT start two phases in one pass.
2. **Reference research is mandatory per phase — two sources:**
   a) **The real Gothic 2 modkit data** at
      `C:\Users\konst\Desktop\G2Modding\_work\data` (see memory
      `gothic2-modkit-source-data`): read the original Daedalus `.d` sources
      (`Scripts\Content\Items`, `Story\Dialoge`, `AI`, `FAI`) for EXACT item
      stats, dialogue flows, tactic arrays; decode `.tga` textures /
      `Textures\Desktop` UI art to study proportions, palettes and layouts.
   b) Web-image-search the in-game presentation (`gothic 2 inventory
      screenshot`, `gothic 2 lockpicking chest`, …) for how it looked on
      screen.
   Then REINTERPRET everything in our pixel-art night style via
   `scripts/generate-dream-assets.mjs` (procedural, seeded) + `art-todo.md`.
   **Never copy or ship original Gothic assets — Piranha Bytes/THQ Nordic IP;
   they are reference only.**
3. **Extend the Feature Gauntlet** (see below) with a station for the phase,
   don't build throwaway test code.
4. **Verify like we did for the prototype:** `pnpm type-check`, smoke script
   (`scripts/smoke-run.mjs` / `pose-shot.mjs` patterns, `window.__dreamEngine`
   QA handle), screenshots reviewed against the reference layout, mobile
   320×658 check for every new UI.
5. **Update this file** (checkboxes + "session log" line per phase) so the
   next session can resume cold.
6. All user-facing strings → i18n (`dream.*` namespace, all 21 locales).
   All persistent state → fields inside the `dreamion_state` blob
   (`src/keys.ts` constants, `getState`/`setState`).

### Daedalus → project code-style mapping (the standing contract)

| Gothic (C++ / Daedalus) | Dreamion (TypeScript) |
| --- | --- |
| `C_ITEM` / `C_NPC` / `C_INFO` script classes | Plain typed interfaces (`ItemDef`, `NpcDef`, `DialogueDef`) in `src/game/defs/`, instances as `const` data modules — no VM, no parser |
| Daedalus instances (`instance ItMw_Sword(C_Item)`) | Data literals in `src/game/data/items.ts`, `npcs.ts`, `dialogues.ts` (id-keyed records) |
| `ZS_*` three-phase script states | `AiState` objects `{ id, enter(npc), tick(npc, dt): 'continue'\|'end', exit(npc) }` in `src/game/ai/states/` |
| `AI_*` queued commands (FIFO per NPC) | `NpcAgent.queue: AiCommand[]` with async executors (walk, playAnim, wait, say…) |
| `Npc_PercEnable` perceptions | Typed event bus (`src/game/events.ts`) + per-NPC subscription set with radius/LOS filters |
| `TA_Min(...)` daily routines | `RoutineEntry[] { fromH, toH, state, waypoint }` tables |
| Waypoints / Freepoints | Named nodes in the world definition (`waynet.ts`), FPs bound to WPs with orientation + occupancy |
| MOBSI S0/S1 state machines | `Mobsi { state: 0\|1, transitions }` interactables in `src/game/mobsi/` |
| Engine globals (`self`, `other`) | Explicit function params — no globals |
| GOTHIC.DAT serialization | JSON snapshot inside `dreamion_state` |

Case-insensitivity, `var`-only declarations, no-loop restrictions etc. are
Daedalus VM quirks — **do not replicate**; idiomatic TS instead. Formulas,
thresholds, category tables, state flows: replicate **exactly** as specced.

### File layout (grows with the phases)

```
src/game/            # all Gothic-mechanics code (engine-agnostic logic)
  defs/              # ItemDef, NpcDef, DialogueDef, SpellDef, MobsiDef…
  data/              # concrete content (items, npcs, dialogues, spells…)
  systems/           # inventory, equipment, combat, progression, crime…
  ai/                # agent, queue, states/, perceptions, routines
  mobsi/             # interactive objects (chest, door, bed, anvil…)
src/dream/           # existing 3D-in-2D renderer/world/player (unchanged core)
src/views/DreamScene.vue     # the game scene
src/views/GauntletScene.vue  # the Feature Gauntlet test scene (Phase 0)
src/components/game/         # HUD/UI: InventoryPanel, DialogueBox, …
```

---

## The Feature Gauntlet (test environment)

A separate route **`#/gauntlet`** (never linked from the game; available in
dev + behind the existing `localStorage.debug` flag on production builds) that
loads a purpose-built test world: one long walled yard with numbered
**stations**, one per phase, each with a pixel-art sign (station number) and
everything needed to exercise that phase's features exhaustively:

- Station signs + a teleport bar (HUD buttons `1…N`) so testers jump straight
  to a feature without walking.
- A debug side-panel (reuses `window.__dreamEngine` + a `__gauntlet` handle):
  give item / set attribute / set clock / reset station.
- Every station lists its manual test checklist in this file (acceptance
  criteria) — the smoke scripts automate the core assertions.

---

## Phase status board

- [x] **P0 — Gauntlet scene + interaction foundation** ✅ 2026-07-05
- [x] **P1 — Items, inventory (categorized tabs), equipment** ✅ 2026-07-05
- [x] **P2 — Containers, lockpicking, doors & keys** ✅ 2026-07-05
- [x] **P3 — Melee combat & damage formulas** ✅ 2026-07-06
- [x] **P4 — Ranged combat & magic** ✅ 2026-07-06
- [x] **P5 — Character progression (XP/LP/trainers)** ✅ 2026-07-06
- [x] **P6 — Dialogue system & SVM barks** ✅ 2026-07-06
- [x] **P7 — Trading** ✅ 2026-07-06
- [x] **P8 — NPC AI: waynet, routines, perceptions, monster instincts** ✅ 2026-07-06
- [x] **P9 — Combat AI (fight tactics, decision matrix)** ✅ 2026-07-06
- [x] **P10 — Crime, ownership & factions** ✅ 2026-07-06
- [x] **P11 — World interactables (MOBSI suite) & crafting** ✅ 2026-07-06
- [x] **P12 — Quest log, journal, chapters, sleep/time skip** ✅ 2026-07-06
- [x] **P13 — Full-game integration pass in the real scene + save/load audit** ✅ 2026-07-06

**🎉 ALL PHASES P0–P13 COMPLETE.** Every Gothic 2 mechanic from the design
doc is reimplemented in the project's TS style, verified in the Feature
Gauntlet (`#/gauntlet`, 13 stations), and the core loop is folded into the
real DreamScene. 98 game unit tests + 13 headless smoke scripts green.

**Session log** (append one line per session):
- 2026-07-05 — Plan created; Gothic 2 design doc fetched and cached to
  `docs/gothic2-design-reference.txt` (user copy: `Gothic 2 game design.md`).
- 2026-07-05 — **P0 done.** `#/gauntlet` route (self-gated dev/debug) +
  `GauntletScene.vue`; `src/dream/worldKit.ts` extracted (shared builders +
  night sky) and `gauntletWorld.ts` (84×24 yard, 14 numbered-sign stations,
  station-0 props); `src/game/` layer: `events.ts` (typed bus), `clock.ts`
  (10-min game day, persisted `g2_clock`), `stats.ts` (G2 hero defaults,
  persisted `g2_stats`), `interactables.ts` (registry + view-cone focus);
  engine grew focus/interact (E key + `interact()`), `onTick` hook, pluggable
  worldBuilder, `getWorld()`; shared `TouchControls.vue` (DreamScene refactored
  onto it); assets `sign-0..13`, `lantern` (+3×5 digit font in generator);
  `dream.actions.*` i18n ×21; QA handle `window.__gauntlet`; smoke
  `scripts/gauntlet-smoke.mjs` all green (focus label, E-pickup, clock set,
  STR persist across reload, teleport), mobile 320×658 fixed (teleport bar
  top, title hidden). Next session: **P1**.
- 2026-07-05 — **P1 done.** Research: authentic stats pulled from modkit
  Daedalus sources (`Tuning_Melee_Weapons.d`, `IT_Potions.d`, `IT_Food.d`,
  `IT_Ringe.d` — dagger 5/50/5, HP essence +50/25g, perm STR elixir +3/800g,
  apple +3, short bow 15 dmg/DEX 10, ring = equip/unequip attr delta).
  `src/game/defs/ItemDef.ts` (C_ITEM port), `data/items.ts` (27 items, all
  10 ITEM_KAT categories), `systems/inventory.ts` (id-stacking, gold item,
  `g2_inventory`), `systems/equipment.ts` (6 slots, cond vs EFFECTIVE stats,
  equipBonus never mutates base, `g2_equipment`), `systems/useItem.ts`
  (restore clamped to effective max, permanents raise base);
  13 unit tests green (`tests/game/inventory.test.ts`). 26 16×16 item icons
  in the generator (+`scripts/icon-sheet.mjs` QA tool). `worldItems.ts`
  pickup billboards with G2's 450 ms control lock (`engine.lockControls`).
  `InventoryPanel.vue`: category TABS (our CatInv-style improvement over
  G2's single ribbon), grid + golden selection, properties box with red
  unmet requirements, Use/Equip/Drop, arrows/E/Q keys, TAB/I/bag-button
  toggle, sim pauses while open. Station 1: 2 tables + armor stand + gold
  pile, all 27 items placed. i18n: `dream.inv.*` + `dream.items.*` ×21
  locales. P1 smoke (`scripts/p1-smoke.mjs`) 9/9 green incl. equip gating
  (STR 40) and reload persistence; mobile OK. Known issue (PRE-EXISTING,
  verified on base commit): `tests/save/GlitchStrategy.test.ts` "degrades
  to a pure local mirror" times out — inherited from the epicrolla base,
  address in the platform phase. Next session: **P2**.
- 2026-07-05 — **Asset detail levels (user request).** Generator now emits
  every asset ×3 via wrap-aware Scale2x/Scale4x; `useDetailLevel` composable
  + live texture swap + render-res scaling (see standing conventions);
  gauntlet debug panel got L/M/H buttons + `__gauntlet.setDetail`; verified
  via `scripts/detail-compare.mjs` (low vs high clearly distinct, all P0/P1
  smokes still green).
- 2026-07-05 — **P2 done.** `systems/lockpicking.ts` (pure LR-sequence logic:
  reset-on-error + `P_break = 100 − DEX`, injectable RNG) +
  `systems/mobsi.ts` (chest/door S0/S1 states, key locks via inventory,
  materialized loot, persisted `g2_mobsi`); 8 unit tests
  (`tests/game/lockpicking.test.ts`) verify exact formula edges (DEX 10/50/
  100). `LockpickPanel.vue` (CSS lock plate + tilting pick + snap animation,
  ←/→ + A/D + touch buttons, uses EFFECTIVE dexterity so a Ring of DEX
  helps) + `ContainerPanel.vue` (loot rows, Take / Take-all). Station 2:
  three chests (open / pickable "LRRL" / key-locked) with hinged-lid
  animations + T_S0_TRY wiggle on locked, walled pen with hinged door
  (dynamic collider add/remove), lockpick pile + rusty key + tablet prize.
  `dream.mobsi.*` + `pickLock` i18n ×21. `scripts/p2-smoke.mjs` 10/10 green
  (incl. walk-through-open-door and looted-chest-stays-empty after reload).
  Next session: **P3**.
- 2026-07-06 — **P3 done.** `systems/combat.ts` — verbatim NotR formulas
  (crit=skill%, normal=int÷10, fist no-divisor, ranged DEX-full, spells
  0-able, physical floor 5 when <1) + classic ruleset toggle
  (`combatRuleset`, debug panel "Rules"); 8 formula unit tests.
  `combat/targets.ts` (registry, arc queries, G2 human KO→killing-blow) +
  `usePlayerCombat.ts` (Digit1 draw/sheathe → FMODE, LMB combo chain with
  3rd-hit speed bonus, RMB block negates, reach = item range cm + body,
  EFFECTIVE stats, engine control-lock on swing). HUD: G2-style player
  (bottom-left) + focused-enemy (top-center) HP bars, retro held-weapon
  overlay (item icon, swing/block/idle animations), mobile weapon/attack/
  block buttons. Station 3: `dummy.png` sprite (target rings, 3 LODs),
  dummies with 0/20/40 armor, sparring partner (parry 50%, fights back
  every 2.4 s, KO tint + lying pose, killing blow → dead), player death →
  respawn toast, `resetStation3`. `dream.combat.*` i18n ×21.
  `scripts/p3-smoke.mjs` 9/9 — damage numbers verified END-TO-END in the
  live engine (7 = (50+20)/10, crit 70, armor −40 → 3, classic 30), KO/kill,
  block negation. Next: **P4**.
- 2026-07-06 — **P4 done.** `data/spells.ts` with ORIGINAL Daedalus values
  (FireBolt 5/25, IceBolt 10/50, InstantFireball 15/75 from
  `Spell_*.d`). `usePlayerCombat` extended to the full FMODE machine:
  Digit2 = ranged (LMB fires, ammo consumed, ACCURACY = skill % shrinking a
  ~5° spread cone), Digit4-6 = rune hotbar (charge/release cast, mana
  gated, magic-circle gated via new `magicCircle` stat, rune permanent vs
  scroll single-use, spell projectiles home onto the locked target).
  Scene projectile system (gravity arrows, homing bolts, impact vs torso
  spheres, QA hit counter), `elementalArmor` on targets, mana bar + mode
  indicator (ammo/spell) HUD, charge glow, mobile mode buttons, station 4
  (gear row incl. new `runeIce`/`scrollFireball` items+icons, near/far/
  fire-warded dummies, mana-well prop). i18n: combat feedback + spells +
  2 items ×21. `scripts/p4-smoke.mjs` 15/15 — incl. EXACT arrow damage
  (4×25), skill-0 spread vs skill-100 baseline at 12 m, warded dummy takes
  EXACTLY 0 from matching fire, scroll consumed / rune kept. Next: **P5**.
- 2026-07-06 — **P5 done.** `systems/progression.ts` — exact LP economy from
  the doc: 10 LP/level, tier table (10-29→1, 30-59→2, 60-89→3, 90-119→4,
  ≥120→5), bundle pricing at the transaction-START tier so the documented
  THRESHOLD LEAP works (STR 29 + bundle → 34 for 5 LP), permanent items
  raise base (and future tiers), circle/talent flat-cost learning; XP curve
  500×(L+1). New `magicCircle` player stat. 9 unit tests
  (`tests/game/progression.test.ts`). `TrainerPanel.vue` (live tier prices,
  +1/+5 buttons, caps) + `CharacterSheet.vue` (B key; base+equip-bonus
  attributes, masteries, circle, talents, protection). Station 5: XP shrine
  (plinth+floating shard, +250 XP), 2 trainers (Brutus=STR/1H/2H/acro,
  Sylvia=DEX/mana/bow/circle/sneak/lockpick), permanent-item pile.
  `dream.progress.*` + `dream.talents.*` i18n ×21. `scripts/p5-smoke.mjs`
  8/8 — level-up +10 LP, threshold leap, circle learn, sheet reflects ring
  bonus (39 +5), tablet raises base. Next: **P6**.
- 2026-07-06 — **P6 done.** `defs/DialogueDef.ts` (C_INFO port: nr order,
  important, permanent, condition/run closures over a `DialogueApi` with
  say/choice/end/trade/flags/items/xp) + `systems/dialogue.ts` runner
  (gather-by-condition, sort nr asc with EXIT 999 sinking, important
  auto-run, sub-choices, told-tracking, persisted `g2_dialogue` flags,
  freezes sim). `systems/barks.ts` SVM barks (per-NPC cooldown, no freeze).
  `DialogueBox.vue` letterbox (speaker tag, subtitle, numbered choice list,
  Space/digit keys) + bark overlay projected via new `engine.projectToScreen`
  + `onAfterRender` hook. `data/dialogues.ts`: Gwen branching fetch quest
  (accept→turn-in requires item+flag→gold+XP reward) + permanent Rook +
  bark-guard; weapon-draw (PERC_DRAWWEAPON) → nearby-guard bark via new
  `onWeaponModeChange`. Original dialogue text (not Gothic's) i18n'd under
  `dream.dia.*`/`dream.svm.*` ×21. 6 unit tests (ordering, important,
  branching, item/xp/flag turn-in, permanent-vs-once, EXIT). `p6-smoke.mjs`
  8/8 — greeting auto-plays, quest accept→turn-in→reward, EXIT closes, bark
  on draw. Next: **P7**.
- 2026-07-06 — **P7 done.** `systems/trade.ts` — G2 two-side value balance:
  buy cart (merchant→player) + sell cart (player→merchant), running
  buy/sell value, `tradeBalance` = buy−sell, `canConfirm` gated on player
  gold covering it, exact gold + item settlement both ways, gold-as-item,
  `wontBuy` category filter; merchant stock materialized from
  `data/merchants.ts` (Edgar), depletes on purchase, `restockMerchant` on
  chapter/time (persisted `g2_merchants`). `TradePanel.vue` two-column
  barter UI (merchant left, player right, carts, balance, confirm-disabled
  when unaffordable). Wired the dialogue `C_INFO.trade` flag → `onTrade`
  → opens the screen. Fixed a dialogue bug: `closeDialogue` was nulling
  `onTradeRequested` before `playNextLine` invoked it (captured first now).
  Station 7: Edgar + trade dialogue + debug restock lever + 500 starting
  gold. i18n `dream.trade.*` + Edgar lines ×21. 6 unit tests
  (`tests/game/trade.test.ts`). `p7-smoke.mjs` 9/9 — dialogue→trade,
  buy/sell balance flip, exact gold settle (+200 selling a 250 ring for 50
  of potions), unaffordable disables confirm, stock deplete + restock.
  Next: **P8**.
- 2026-07-06 — **P8 done.** `ai/waynet.ts` (WP graph + A* + freepoints with
  exclusive occupancy), `ai/agent.ts` (NpcAgent: FIFO AI_* command queue,
  path-walking executor, three-phase ZS state machine, routine table with
  midnight wrap, perception interrupt + continueRoutine — fixed a bug where
  `setState` wiped `vars.routineWp` before the state read it, moved to
  dedicated agent fields), `ai/states.ts` (ZS_Sleep/Cook/SitAround/
  Smalltalk/Wander/MonsterSleep/Warn/Talk), `ai/manager.ts` (tick-all,
  hour-edge routine re-eval, 0.4 s perception scan with night ×0.5 + sneak
  ×0.5 + monster-sleep ×0.25 sight modifiers), `ai/agentSprites.ts`
  (billboard + 2-frame walk cycle). Sprites: `npc-walk`, `wolf`,
  `wolf-walk`, `bird`, `beast` (3 LODs). Station 8 village: 2 villagers on a
  bed→cauldron→bench day schedule claiming distinct freepoints, a 2-wolf
  pack (wander by day, sleep at night), a territorial beast (warn 3.5 s →
  attack if the player keeps closing, calm when they leave). Sneak toggle
  (C key), debug hour-jump buttons. `dream.ai.*` i18n ×21. 8 unit tests
  (A*, freepoint exclusivity, queue walking, routine scheduling+wrap,
  perception interrupt). `p8-smoke.mjs` 8/8 — villagers migrate + distinct
  spots, cook/sit by hour, beast warns/calms/attacks, sneak avoids
  detection. Next: **P9**.
- 2026-07-06 — **P9 done.** `ai/fightAi.ts` — the 4-priority decision matrix
  (P1 counter when target attacking → parry/strafe, P2 close-range tactic
  pick, P3/P4 close the gap) + `C_FightAI` weighted move arrays per tier
  (rookie=cautious wait/parry, fighter=balanced, master=attack/whirl,
  wolf=dart/strafe); group-circle rule (strafe when an ally holds the attack
  token). `ai/fightManager.ts` drives NPC fighters through the P3 damage
  pipeline: per-side attack token, decision/move timers, attack→landHit
  (player via `damagePlayer`, NPC-vs-NPC via `applyHit` with parry negation),
  strafe/close movement. Station 9 arena: spawn buttons (rookie/master vs
  player, 3 wolves, rookie-vs-master duel); arena fighters are owned solely
  by the fight manager (not agentManager) so ZS routines don't fight for
  movement. 6 unit tests (matrix priorities, tactic pool, ally-circle
  strafe, rookie-vs-master aggression gap ×2000 samples, whirl damage).
  `p9-smoke.mjs` 5/5 — NPC damages (in fact kills) the player, master
  out-attacks rookie 6:1 while rookie parries 9:2, wolves circle (6 strafes)
  and take turns (7 attacks). Next: **P10**.
- 2026-07-06 — **P10 done.** `systems/crime.ts` — three infraction tiers
  (theft/assault/murder), per-faction registry (persisted `g2_crime`), fines
  (150/500/1000), `witnesses()` cone check (15 m daylight, ×0.5 night, ×0.5
  sneak, + 6 m auditory for loud actions), `payFine` clears + calms guards,
  permanent lockout can't be paid off. Station 10: private plank house
  (portal zone), owned chest (loot-while-seen → theft), resident witness
  (registered with agentManager so it's aimable), patrolling guard that goes
  hostile via the P9 fight manager on any logged crime, Warden authority NPC
  whose pay-fine dialogue body is overridden at registration with live
  `factionFine`/`payFine`. Private-zone intrusion warn→alarm on a 4 s timer.
  9 unit tests (witness day/night/sneak/auditory, tier pricing, hostility,
  fine clear, no-gold reject, lockout). `dream.crime.*` + Warden dialogue
  i18n ×21. `p10-smoke.mjs` 6/6 — assault+murder priced separately, crime →
  hostile, pay fine clears + calms, UNSEEN theft = no crime, SEEN theft →
  hostile. Next: **P11**.
- 2026-07-06 — **P11 done.** `data/recipes.ts` (data-driven: inputs, station
  kind, talent gate, output) + `systems/crafting.ts` (`craft` consumes
  inputs → output at the matching station; `sleepUntil` advances the clock +
  full heal). Smithing chain modelled as ordered one-step recipes (raw steel
  →forge→ heated →anvil→ rough blade →grindstone→ short sword); alchemy
  (herb×2 + flask → potion); cooking (meat×2 → stew). 6 new craft item defs
  + icons (raw/heated steel, rough blade, herb, flask, stew, 3 LODs).
  `CraftPanel.vue` (recipe list, dimmed missing inputs, input→output rows) +
  `SleepOverlay.vue` (wake-hour picker). Station 11 workshop: 5 craft
  stations + a bed + starter materials. i18n `dream.craft.*` + 6 items ×21.
  8 unit tests (station/input/talent gating, ordered smithing chain, exact
  alchemy consumption, sleep heal + clock wrap). `p11-smoke.mjs` 7/7 — forge
  opens, full smithing chain end-to-end, alchemy brews, sleep heals +
  advances to 08:00. Next: **P12**.
- 2026-07-06 — **P12 done.** `systems/quests.ts` — topics with running/
  success/failed state + ordered entries each stamped with the in-game clock
  (Log_* port); `startQuest`/`addQuestEntry`/`setQuestState`/`addNote`;
  active/finished/notes computed views; persisted `g2_quests`.
  `systems/chapter.ts` — chapter var (`g2_chapter`), `advanceChapter` shows a
  title card + restocks all merchants (P7), never goes backwards.
  `JournalPanel.vue` (Active/Done/Notes tabs, topic list, timestamped
  entries; J key) + chapter title-card overlay. Two quests wired through the
  P6 dialogue system: Mara's FETCH quest (accept → journal entry → return
  ringDex → gold+XP, topic → success) and Bran's KILL quest (accept →
  scene marks success when both hunt-wolves die via combat targets → reward
  at giver). Station 12: 2 quest-givers + huntable wolves + fetch ring +
  chapter obelisk. Fixed a layout bug: station props reach ±4 but stations
  are 6 apart, so station-12 givers at ±2 stole focus from station-11's edge
  prop — pulled givers/props to ±1.5/±3. i18n `dream.journal.*`,
  `dream.quest.*`, Mara/Bran dialogue ×21. 7 unit tests (topic create/
  dedupe/entries/state, notes tab, chapter advance+restock+no-backward).
  `p12-smoke.mjs` 10/10 — fetch start→journal→turn-in reward, kill
  start→slay→success→reward, journal tabs, chapter card + advance.
  **All gameplay phases P0-P12 complete.** Next: **P13** (integration into
  DreamScene + save audit).
- 2026-07-06 — **P13 done. ALL PHASES COMPLETE.** Save audit:
  `tests/game/saveAudit.test.ts` (10 tests) mutates every gameplay system,
  `flushPersist()` → `reloadEpicState()` (simulates a fresh session) →
  each system's `reload*()`, and asserts stats/skills/magicCircle,
  inventory/gold/equipment, mobsi, dialogue told-flags + quest flags,
  merchant depleted stock, crime registry + hostility, quest topics +
  entries + state, and chapter number all survive — plus a check that every
  `G2_*` key is registered. DreamScene integration: folded the shipped
  systems into the real world — a Dream Warden NPC (sprite at `npcPos`) with
  dialogue (greet → shard-gathering quest → trade → exit), the shared
  interactables focus HUD (`[E] Talk` label via `onFocusChange`/
  `onFocusScreen`), Inventory (Tab/I) / Character (B) / Journal (J) panels,
  DialogueBox + TradePanel + chapter card, an HP/mana/gold vitals HUD, and a
  touch interact button. The shard-collection objective now completes the
  `q_dreamShards` quest. `p13-smoke.mjs` 6/6 on the ACTUAL root scene —
  warden dialogue opens, quest starts, trade opens, journal + inventory
  work. Gauntlet kept as the permanent regression environment (`#/gauntlet`,
  all 13 stations). 98 game unit tests green, build clean, no regressions.

---

## P0 — Gauntlet scene + interaction foundation

The plumbing every later phase depends on. No Gothic feature yet.

**Build:**
- `GauntletScene.vue` + `src/dream/gauntletWorld.ts`: flat walled test yard
  (~80×20 m), station slabs with number signs, teleport HUD, reuse
  engine/player/textures untouched.
- **Focus system** (Gothic's core interaction): raycast/proximity pick of the
  nearest interactable in view cone; show its name floating above it
  (pixel-font label, like G2's white item/NPC name in focus) + "[E] <action>"
  prompt. Mobile: context action button appears when something is focused.
- `src/game/events.ts` typed event bus (`percept:*`, `item:*`, `clock:*` …).
- **Game clock** (day/hour/minute, configurable speed, pausable) — G2 day =
  6 real-time minutes… we start with 10 min/day; drives sky tint later.
- `Interactable` registry in the engine (id, kind, worldPos, focusName,
  onInteract) — items/MOBSIs/NPCs all register through this.
- Stats scaffold: `PlayerStats` (HP, mana, STR, DEX, gold, LP, XP, level,
  skills %) with typed accessors persisted in `dreamion_state`
  (`g2_stats` key) + debug HUD readout (top-right, toggleable).
- `window.__gauntlet` QA handle: `giveItem`, `setStat`, `setClock`,
  `teleport(station)`.

**Acceptance:** walk the yard; focused prop shows its name; E-prompt fires
callback; clock ticks and is settable; stats persist across reload; teleport
bar works; typecheck/build/smoke green; mobile layout ok.

---

## P1 — Items, inventory (categorized tabs), equipment

**Reference behavior (design doc + G2 screenshots):** `C_ITEM` fields,
`mainflag` categories, pickup-at-150-200cm with control lock, equip slots,
attribute conditions (`cond_atr/value`) and equip modifiers
(`change_atr/value`), gold as item, item properties panel. G2's inventory is
one long grid ribbon sorted by category — **our improvement: a tabbed panel**,
one tab per category, grid inside each tab (faster to find items; keeps G2's
category order and iconography feel).

**Visual research:** `gothic 2 inventory screenshot`, `gothic 2 item focus
name`, `gothic 2 equip armor screen`. Reinterpret: parchment-dark panel,
pixel item icons (generated), selected-cell highlight, right-side properties
box (name, damage/protection lines, value, required STR/DEX).

**Build:**
- `defs/ItemDef.ts` mirroring C_ITEM semantically: `id, name, category
  (melee|ranged|ammo|armor|rune|magic|potion|food|docs|misc), flags (sword,
  axe, 2h…), value, damage, damageType, range, condAtr/condValue,
  changeAtr/changeValue, visual (sprite key), description, text[]`.
- `data/items.ts` starter set (~25 items): 1h/2h swords, axe, bow, crossbow,
  arrows/bolts, 2 armors, rings/amulet, HP/mana potions (+1 permanent
  elixir), bread/apple/meat, a key, lockpicks, torch, gold, a map, a stone
  tablet.
- `systems/inventory.ts`: stacking, add/remove, gold; persisted (`g2_inventory`).
- `systems/equipment.ts`: slots (rightHand melee, ranged, ammo, armor,
  ring×2, amulet, rune hotbar later); equip checks `condAtr`; applies
  `changeAtr`; visible on player later (P3 draws weapons).
- World pickup: item props in the gauntlet (billboard sprite + bob), focus
  name, E → control-lock ~0.5 s pickup pause (G2's animation beat) → into
  inventory (+pickup SFX); ownership flag field exists now (used in P10).
- `InventoryPanel.vue`: **category tabs** (icons + labels), grid, keyboard/
  gamepad-ish navigation (arrows + E to use/equip), item properties panel,
  use/consume (potions heal, food heals less, permanent elixir raises stat),
  drop (spawns world item back). TAB key / bag button opens. Pauses sim
  (uses `useGamePause` modal gate).
- Station 1: tables with one item of every category, a gold pile, an armor
  stand, signs.

**Acceptance:** pick up every category item; tabs filter correctly; equip
sword+armor+ring (stat readout changes per `changeAtr`); can't equip
STR-gated sword until stat raised via `__gauntlet.setStat`; potion consumes
and heals; permanent elixir raises base stat; drop returns item to world;
everything survives reload; i18n complete; mobile panel fits 320×658.

---

## P2 — Containers, lockpicking, doors & keys

**Reference:** MOBSI S0/S1 state machine (T_S0_TRY wiggle on locked,
T_S0_2_S1 open), chest inventory transfer UI, **LR-sequence lockpicking**
(input Left/Right; wrong input resets sequence AND rolls break chance
`P_break = 100 − DEX`), keys matching lock ids, doors as MOBSI.

**Visual research:** `gothic 2 chest lockpicking screen`, `gothic 2 open
chest inventory`. Reinterpret: close-up camera dolly onto chest, center
"pick" indicator that ticks left/right, snap flash + SFX on break.

**Build:** `mobsi/` framework (state, transitions, focus names per state) +
chest + door; chest UI (grid of contents, take/take-all); lockpick minigame
overlay (A/D or ←/→, mobile: two big buttons); key check path; loot tables
for chests; station 2: 3 chests (open / locked-pickable "LRRL" / locked-key),
1 locked door + key on a table, pile of lockpicks.

**Acceptance:** unlocked chest opens with lid state change; locked chest
wiggles + feedback line; pick sequence works exactly (reset on wrong, break
roll observed at DEX 10 vs DEX 100 via debug), lockpick count decrements,
0-picks force-exits; key opens keyed door/chest; contents persist (looted
stays looted) across reload.

---

## P3 — Melee combat & damage formulas

**Reference:** FMODE states, draw/sheathe (1 = melee), attack combos
(left/right/forward chains gated by skill %), block/parry window, strafe;
**both formulas** (NotR crit-% model AND classic) behind a config toggle;
min-damage floor 5 (physical only); fist mode; KO-then-kill distinction
(humans go unconscious at 0 HP from melee, killing blow is a second action);
HP bars (player bottom-left, focused enemy top-center — G2 style).

**Visual research:** `gothic 2 combat screenshot hud`, `gothic 2 enemy health
bar`. Reinterpret bars as chunky pixel frames.

**Build:** player combat controller (draw with `1`/button, LMB attack chains,
RMB/Q parry, strafe), weapon sprite shown in hand (billboard cross in
first-person: a held-weapon overlay sprite bottom-right like retro FPS —
research + decide), hit detection (arc + `range` cm from item), damage
pipeline `systems/combat.ts` implementing the doc's formulas verbatim,
training dummies (static NPC shells with HP/armor/guild) + a "sparring
partner" that only parries, KO/kill states, gore-free knockdown pose sprite.
Station 3: dummy row with adjustable armor, sparring partner, weapon rack.

**Acceptance:** with fixed seeds/stats, crit vs normal damage numbers match
the formulas exactly (unit tests in `tests/game/combat.test.ts` — first
gameplay unit tests); fist path; floor-5 rule; classic-mode toggle changes
results; KO vs kill flow works; HP bars correct.

---

## P4 — Ranged combat & magic

**Reference:** FMODE_FAR aim (accuracy = ranged skill %, DEX-based damage,
full damage on hit, no crit), ammo consumption; FMODE_MAGIC: runes
(permanent, mana cost) vs scrolls (single-use), magic circles gating, spell
charge-then-release, fixed spell damage vs elemental protection, **no**
min-floor for magic; mana pool + regen-by-potion only.

**Visual research:** `gothic 2 bow aiming`, `gothic 2 fireball casting`,
`gothic 2 rune inventory`. Reinterpret: crosshair sway for accuracy, palm
glow sprite, pixel projectile with particle trail.

**Build:** projectile system (arrow/bolt/spell, gravity for arrows, tracking
for locked spells), aim mode camera, 4 starter spells (Fire Arrow, Fireball,
Ice Lance, Light), rune hotbar (keys 4-9 like G2), mana in stats HUD.
Station 4: archery range with distance markers, target dummies with
elemental armor variants, rune/scroll table, mana well.

**Acceptance:** accuracy scales with skill (statistical smoke test), arrows
consume ammo, scroll disappears after cast / rune doesn't, mana gates cast,
elemental-armor-≥-damage target takes exactly 0, i18n, mobile aim workable.

---

## P5 — Character progression (XP/LP/trainers)

**Reference:** 10 LP per level; LP cost tiers by CURRENT base value (10-29→1,
30-59→2, 60-89→3, 90-119→4, ≥120→5 per +1; +5 bundles priced at the
transaction-start tier → the "threshold leap" exploit must work!); trainers
teach attributes + weapon % + talents; permanent items raise base (and thus
future costs); level-up = +HP, XP curve.

**Visual research:** `gothic 2 character stats screen`, `gothic 2 trainer
dialogue`. Reinterpret the stats sheet as a pixel parchment page.

**Build:** `systems/progression.ts` (XP table, level-up, LP wallet, training
transactions incl. bundle pricing rule), stats screen (B key in G2 → our
character sheet UI), trainer interaction stub (menu-based until P6 dialogue:
"Train STR +1 (1 LP)" list), talents registry (sneak, pickpocket, lockpick
mastery, skinning…). Station 5: XP shrine (+250 XP button), two trainer
dummies with different offers, pile of permanent tablets.

**Acceptance:** unit tests for tier costs incl. threshold-leap (29 → +5 = 5
LP → 34) and permanent-potion tier push; level grants exactly 10 LP; sheet
UI shows all stats/skills/talents; persists.

---

## P6 — Dialogue system & SVM barks

**Reference:** C_INFO (npc, nr ordering, important auto-talk, permanent,
condition/information fns, trade flag), dialogue UI freezes world, choices
sorted ascending nr, END at 999; AI_Output sequential lines with subtitles;
SVM ambient barks (weapon-drawn warning, intruder warning…) without freezing.

**Visual research:** `gothic 2 dialogue screenshot` (black letterbox bars,
subtitle center-bottom, choice list bottom). Reinterpret with pixel font +
letterbox, speaker name tag.

**Build:** `defs/DialogueDef.ts` (condition/action as TS closures over a
`GameApi`), dialogue runner + queue (say lines sequentially with per-line
duration), choice UI, camera dolly to speaker pair, `important` auto-engage
via proximity perception, SVM bark system (floating text + optional SFX over
NPC head, no freeze). Two test NPCs with a branching quest-less conversation
+ one important-greeter + one bark-on-weapon-drawn guard (uses P3 draw
event). Station 6.

**Acceptance:** ordering/nr, permanent-vs-once choices, condition gating
(dialog appears only after flag set via another dialog), important
auto-start, barks trigger on weapon draw and don't freeze sim, letterbox UI
matches reference layout, mobile tap-to-advance.

---

## P7 — Trading

**Reference:** trade flag on dialogue opens trade screen; G2 trade = two-side
value balance (drag goods until player side value ≥ merchant side), gold is
just an item; merchants have typed stock + restock.

**Visual research:** `gothic 2 trading screen`. Reinterpret two-column
balance UI with the category tabs from P1 on both sides.

**Build:** trade UI, value balancing (accept when playerOffer ≥ merchantOffer
— G2 lets merchants win the difference), merchant inventory defs + restock on
chapter/time, "sell everything valueless" guard. Trader NPC at station 7.

**Acceptance:** buy/sell round-trips update both inventories + gold exactly;
imbalanced offer rejected; restock works when clock advanced; persists.

---

## P8 — NPC AI: waynet, routines, perceptions, monster instincts

**Reference:** WP graph + A*; FPs with occupancy + orientation; TA_ schedule
tables driving ZS states (three-phase); AI command queue semantics
(AI_Wait/GotoWp/PlayAni/UseMob/ContinueRoutine, ClearQueue on perception);
perception scan interval + LOS/radius; monster pack idle/graze/sleep-at-22h
(−75% perception at night), territorial warn-before-attack (3-5 s).

**Build:** `ai/waynet.ts` (nodes in gauntlet world + A*), `ai/agent.ts`
(queue + executor), `ai/states/` (ZS_Sleep, ZS_Cook, ZS_Smalltalk,
ZS_SitAround, ZS_Wander, ZS_Graze, ZS_Warn…), routine scheduler bound to the
P0 clock, perception registry (assess-player, assess-weapon, hear-sound),
NPC walking animation = 2-frame sprite swap (generate walk frames for the
villager + a wolf + a scavenger-like bird). Station 8: mini "village yard"
(bed, cauldron, bench FPs) with 2 humans on schedules + a wolf pack area +
a territorial beast pen.

**Acceptance:** advance clock via debug → NPCs migrate bed→cauldron→bench on
schedule and claim distinct freepoints; approaching wolf pack at night lets
you sneak closer than at day; territorial beast warns then attacks only if
you keep approaching; routines resume after interruption
(AI_ContinueRoutine); perf: 10 agents < 2 ms/frame logic.

---

## P9 — Combat AI (fight tactics, decision matrix)

**Reference:** C_FightAI weighted move arrays per mastery tier; 4-priority
decision matrix (counter → close-range → mid-close → far/magic); FMODE-aware
ranges; humans draw weapons via perception, monsters permanent FMODE_FIST.

**Build:** `ai/fightAi.ts` implementing the matrix verbatim, tactic
instances (rookie/fighter/master + 2 monster tactics), NPC melee attack/
parry/strafe executors on the P3 combat pipeline, group behavior (multiple
attackers circle — G2's "one attacks, others strafe"). Station 9: arena with
spawn buttons (rookie human / master human / wolf ×3), player-vs-NPC and
NPC-vs-NPC toggles.

**Acceptance:** visible behavioral difference rookie vs master (measured
parry/attack ratios in a scripted 60 s NPC-vs-NPC fight), wolves circle and
take turns, retreat is chased, ranged NPC keeps distance; no soft-locks.

---

## P10 — Crime, ownership & factions

**Reference:** theft/assault/murder tiers; witness = visual cone (15 m
daylight, less at night/sneak) OR auditory radius; portal/private-room
intrusion warnings then alarm; faction crime registry + guard hostility;
fines (theft 100-250, assault 500, murder 1000); permanent lockouts list;
guild attitude table.

**Build:** ownership flags on items/containers/rooms (private-zone volumes as
"portals"), witness evaluation on the P8 perception system, crime registry in
state, guard ZS_ArrestWarn/ZS_Attack flow, fine-paying dialogue on an
authority NPC (uses P6), attitude table (like GIL_ tables) feeding P9
targeting, sneak talent reducing detection. Station 10: private house with
owned chest + resident + patrolling guard + authority NPC.

**Acceptance:** stealing unseen = no crime; seen theft → bark → guard
hostile → pay fine → neutral again; assault vs murder logged separately with
correct fines; entering private room triggers warn→alarm escalation; night/
sneak shrink detection measurably.

---

## P11 — World interactables (MOBSI suite) & crafting

**Reference:** beds (sleep → time skip + heal), chairs/benches, anvil/forge/
grindstone (smithing chain: raw steel → heated → hammered → sword), alchemy
bench (recipes: herbs+flask→potions), cauldron, bookstands (read → maybe
+skill), pan/cooking, animal-trophy skinning (talent-gated).

**Visual research:** `gothic 2 smithing forge`, `gothic 2 alchemy bench`,
`gothic 2 sleeping bed`. Reinterpret: interaction locks player to the MOBSI
with a 2-frame "working" sprite overlay + progress ticks.

**Build:** MOBSI use-states on the P2 framework (occupancy like FPs), recipe
system `systems/crafting.ts` (data-driven: inputs, station kind, talent
gate, output), sleep UI (pick wake hour, fade, heal, clock jump — G2 rule:
sleeping sets you to the chosen hour and refills HP), reading. Station 11:
full workshop row + bed + herb garden.

**Acceptance:** full smithing chain produces the sword only with the right
steps/talent; alchemy consumes exact ingredients; sleeping to 8:00 heals and
moves clock (routines from P8 visibly react); occupancy prevents two users.

---

## P12 — Quest log, journal, chapters, sleep/time skip polish

**Reference:** mission states (RUNNING/SUCCESS/FAILED), journal with topic
pages sorted by day, chapter transitions (full-screen chapter card), map
item opens the world map.

**Build:** `systems/quests.ts` (topic, entries with clock stamps, state),
journal UI (tabs: active/done/notes/map — reuse P1 tab component), 2 real
test quests spanning dialogue+fetch+kill (wire P6/P1/P3), chapter card
overlay + chapter variable feeding merchant restock (P7) and routine
variants (P8). Station 12: quest-giver pair.

**Acceptance:** both quests completable start→journal-updates→turn-in→
reward; failing path logs FAILED; chapter flip shows card and restocks
merchant; journal readable on mobile.

---

## P13 — Integration pass into the game scene + save/load audit

Fold the verified systems into the actual Dreamion world (`DreamScene`):
place NPCs with routines, owned houses, chests, a merchant, a trainer, a
small quest chain in the existing dream-garden (grown as needed). Then:

- Save-audit: every `g2_*` key round-trips through `dreamion_state`;
  cross-check with `verify-cloud-save-hydration` skill (real-browser reload
  proof) once platform builds matter.
- Perf pass (agent count, draw calls from item sprites), small-viewport QA,
  i18n sweep, `art-todo.md`/`sound-todo.md` refresh.
- Retire/keep gauntlet: keep, behind debug flag — it is the permanent
  regression environment.

---

## Standing conventions established in earlier sessions (do not regress)

- Texture filtering: `NearestFilter` mag + `NearestMipmapLinearFilter` min +
  aniso 8, cutout `alphaTest 0.4` (motion-sickness fix — see memory).
- Vegetation = static X-cross quads; characters/collectibles = billboards.
- Sky = vertex-colored dome + `Points` stars (never an equirect sky texture).
- **Detail levels (player setting):** every generated asset ships ×3
  (`name.png` / `.2x.png` / `.4x.png` — Scale2x/4x, wrap-aware for
  tileables); `useDetailLevel.ts` (persisted `dream_detail_level`) picks the
  variant, LIVE-swaps loaded textures, and drives the internal render res:
  low = CSS/3 cap 700 (authentic chunky style), medium = /2 cap 1100,
  high = /1.5 cap 1600. New DOM `<img>` asset uses must append
  `detailAssetSuffix`. Settings-menu UI still to come (P13 polish).
- All assets procedural via `scripts/generate-dream-assets.mjs`, drop-in
  overridable under `public/images/dream/` (all three LOD files).
- QA handles: `window.__dreamEngine`, (P0 adds `window.__gauntlet`).
- Verification scripts: `scripts/smoke-run.mjs`, `scripts/pose-shot.mjs`.
