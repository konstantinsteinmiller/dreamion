# The Armourer's Trade — Skin → Leather → Armour

The hunting-and-leatherworking chain: a per-monster trophy table, five learnable
talents, two craft stations, and the teacher who sells them. Modelled on Gothic
2's `B_GiveDeathInv` trophy system, with one deliberate correction (§4) and one
outright invention (§5).

---

## 1. The chain

| stage | where | gate | in | out |
|---|---|---|---|---|
| harvest hide | any carcass, on plunder | `skinning` ≥ 1 | a skinnable monster | `skin` ×1–3, `fell` ×1 (bears) |
| harvest horn | any carcass, on plunder | `hornCutting` ≥ 1 | a horned monster | `monsterHorn` ×1 |
| tan | tanning rack | `tanning` ≥ 1 | `skin` ×3 | `leather` ×1 |
| harden | tanning rack | `hardening` ≥ 1 | `leather` ×2 | `hardenedLeather` ×1 |
| assemble (armour) | **forge** | pattern **learned** from Dorn (LP) | see §6a | one of the nine armours |

Recipes: `src/game/data/recipes.ts:98-140`. Items: `src/game/data/items.ts:139-168`
(the armours) and `:332-339` (the materials — `skin` 6g, `leather` 14g,
`hardenedLeather` 40g, `fell` 35g, `monsterHorn` 45g).

The full cost of one heavy armour, counted back to the beast: 6 hardened leather
= 12 leather, plus 4 leather = 16 leather = 48 skins ≈ 16 bears or 24 wolves.
`fell` and `monsterHorn` are **not** inputs to anything — they are pure sale
goods and guild-bounty targets (see §9).

---

## 2. The trophy table — `src/game/data/trophies.ts`

This is the file you edit to change what a monster gives up. Everything else in
this document follows from it.

### Adding a trophy

Find the monster's `MonsterKind` in `MONSTER_TROPHIES` (`trophies.ts:62-102`) and
add a `TrophyDrop`. The table is a `Partial<Record<MonsterKind, TrophyDrop[]>>`,
so a kind that is absent simply yields nothing and a new key needs no other
registration:

```ts
warg: [{ item: 'skin', count: 2, talent: 'skinning' }],
```

A kind may carry as many drops as you like, each with its own independent talent
gate. That is how the Thorny Bear pays hide to a skinner and a horn to a
horn-cutter off the same carcass, and pays both to someone who has learned both:

```ts
thornyBear: [
  { item: 'skin', count: 3, talent: 'skinning' },
  { item: 'fell', count: 1, talent: 'skinning' },
  { item: 'monsterHorn', count: 1, talent: 'hornCutting' }
],
```

### `TrophyDrop` (`trophies.ts:52-59`)

| field | meaning |
|---|---|
| `item` | any id from `@/game/data/items` — unvalidated at compile time, so typo it and the drop silently renders as a missing icon |
| `count` | stack size that lands in the corpse |
| `talent` | a `SkillId`; the drop appears only when the player's value is **> 0**. Any positive tier opens it — the table has no notion of tiers, only of learned/not-learned |

### The API around it

| export | line | role |
|---|---|---|
| `trophiesFor(kind, skills)` | `:105-106` | the drops this kind yields to *these* talents; filters on `> 0` |
| `hasTrophies(kind)` | `:111` | does this kind have ANY trophy, talents aside — the scene uses it to keep a skinnable carcass plunderable even when its base loot rolled empty |
| `harvestTrophies(corpseId, kind)` | `:137-145` | tops the corpse up, each trophy once (§4) |
| `resetTrophyGuard(corpseId)` | `:121-123` | forget what a corpse has given; call on (re)creation, since corpse ids are reused across visits |

### Who has hide, and who does not

The table is the **only** source of truth for skinnability. It replaced an
inference from `MONSTER[kind].species === 'beast'` in `DungeonScene`, which was
wrong: `species` is the AI/sprite selector, and its `beast` bucket also holds
golems, wraiths, undead, the fungal line and the Abyssal Titan. A skinning player
used to peel hide off a stone golem.

Included, and why:

- **small vermin** — `crawler`, `lurker`, `molerat`, `swamprat`: `skin` ×1.
- **canines** — `warg`, `stalker`, `hellhound`, `iceWolf`: `skin` ×2.
- **big hided brutes** — `guardian`, `ogre`: `skin` ×2 + `monsterHorn` ×1.
- **bears** — `iceBear`, `shadowBear`, `thornyBear`: `skin` ×3 + `fell` ×1, and
  `thornyBear` additionally a horn. Bears are the only source of `fell` in the
  game; `tests/game/trophies.test.ts:63-70` asserts that exclusivity, so adding
  `fell` to a fifth monster will fail the suite on purpose.
- **hideless but horned** — `orc`, `revenant`, `abyssalTitan`, `sporeColossus`,
  `moltenColossus`: `monsterHorn` only.

Excluded, and why: nothing that does not genuinely wear skin or fur gives hide —
`goblin`, `harpy`, `gnome`, `dragonfly`, every golem (`iceGolem`, `swampGolem`),
`emberWraith`, the undead (`wight`, `revenant`), the fungal line (`sporeling`,
`myconid`, `sporeColossus`), `dreadKnight`, the human raiders (`bandit`,
`marauder`) and `abyssalTitan`. `magmaHound` is excluded too — unlike its
hellhound cousin it is a thing of molten rock, not a pelted animal.

Note the distinction: `orc`, `revenant`, `abyssalTitan`, `sporeColossus` and
`moltenColossus` are *hideless* but still *trophyable* — they give the horn and
nothing else. "No hide" and "no trophy" are different statements, and
`tests/game/trophies.test.ts:95-131` pins both.

---

## 3. Base loot vs trophies

Two separate mechanisms produce a corpse's contents, and they run at different
times.

**Base loot** — `rollCorpseLoot` (`DungeonScene.vue:374-401`) rolls at the moment
of death from a seeded RNG keyed on the monster's id. Animal-likes (`species`
`wolf` or `beast`) always carry raw meat, no talent required; humanoid raiders
carry gold, provisions, sometimes ammo, a lockpick, a potion or a spare blade. A
floor-vault key rides along if this monster is its holder. **Trophies are
deliberately not rolled here.**

**Trophies** — resolved on plunder. The death handler (`DungeonScene.vue:352-357`)
does:

```ts
const loot = rollCorpseLoot(id)
if (loot.length === 0 && !(mkind && hasTrophies(mkind))) return // truly nothing to plunder
resetTrophyGuard(cid)
defineMobsi({ id: cid, kind: 'chest', loot }, true)
```

and the plunder interactable calls `harvestTrophies(cid, kind)` first thing in
`onInteract` (`DungeonScene.vue:365`), before checking whether the corpse is
empty. The `hasTrophies` guard on line 355 matters: without it a bear whose base
loot happened to roll empty would never register a plunder prompt, so the hide
would be unreachable.

---

## 4. Why we resolve at loot time (and Gothic 2 does not)

Gothic 2 calls `B_GiveDeathInv(self)` from `ZS_Dead.d:122` — the instant the
monster dies. Trophies are therefore resolved against the talents the player held
*at the moment of the kill*. Learn skinning afterwards and every carcass already
lying in the world is permanently barren. The talent is retroactively worthless
against your own back-catalogue of kills.

Gothic 2 knows this is a problem and papers over it rather than fixing it:
`B_TeachPlayerTalentTakeAnimalTrophy.d:58-72` retro-fills the four named dragon
corpses at *learn* time —

```
if (trophy == TROPHY_DragonScale) {
    PLAYER_TALENT_TAKEANIMALTROPHY[TROPHY_DragonScale] = TRUE;
    CreateInvItems (Swampdragon, ItAt_DragonScale, 12);
    CreateInvItems (Rockdragon,  ItAt_DragonScale, 12);
    ...
```

— because the dragons are unique, unmissable, and the bug would be unmissable
with them. Every non-unique monster in the game just eats it.

We resolve the table when the player **plunders** instead. `harvestTrophies`
(`trophies.ts:137-145`) reads `playerStats.value.skills` at that instant, so a
hunter who kills a bear untrained, finds the Armourer, learns skinning and walks
back to the same carcass gets the hide. `tests/game/trophies.test.ts:148-157`
is named after the bug it prevents.

### The double-add guard

Resolving repeatedly needs a guard, or every search would restock the corpse.
G2's is `slf.aivar[AIV_DeathInvGiven]` (`B_GiveDeathInv.d:13`, set at `:370`) — a
single boolean per corpse, which is all a death-time system needs.

Ours is finer-grained: a `Map<corpseId, Set<itemId>>` (`trophies.ts:117`) tracking
which trophy *items* a corpse has already given. Per-item rather than per-corpse
is the whole point — a hunter who plunders a Thorny Bear with only `skinning`,
then learns `hornCutting`, must get the horn on the next search **and must not
get a second hide**. A single boolean cannot express that.

`harvestTrophies` filters to `fresh` drops (talent held, not yet given), returns
early if none, and otherwise re-materializes the corpse through the public mobsi
API:

```ts
const loot = [...(mobsiState(corpseId)?.loot ?? []), ...fresh.map(...)]
defineMobsi({ id: corpseId, kind: 'chest', loot }, true)
```

Carrying `mobsiState(corpseId)?.loot` forward — the loot that is **left**, not
the loot originally defined — is what keeps already-taken items taken. Pocket the
meat, learn skinning, come back: you get the hide and the meat is not resurrected
(`tests/game/trophies.test.ts:180-188`).

The guard is **in-memory only** — it is a module-level `Map`, not persisted.
Corpses are ephemeral (`defineMobsi(..., fresh = true)` on every death) and
`resetTrophyGuard` fires on creation, so a reload that respawns the floor
rebuilds both sides consistently. Do not add a persisted corpse without revisiting
this.

---

## 5. What we took from Gothic 2, and what we did not

The modkit lives at `C:\Users\konst\Desktop\G2Modding\_work\data`. It is
**reference only** — read it to get the shape of a system right, reinterpret it,
never ship its data, text or assets.

**How G2 really does it.** `Constants.d:1078-1093` declares fourteen trophy types
as integer constants (`TROPHY_Teeth` = 0 … `TROPHY_ReptileSkin` = 13,
`MAX_TROPHIES` = 14), and `Constants.d:1095` declares the talent as a bool array
indexed by them:

```
var int PLAYER_TALENT_TAKEANIMALTROPHY[MAX_TROPHIES];
```

`B_GiveDeathInv.d` is then a two-level nest: an outer `if` per trophy type gated
on that array, and inside it a flat list of `if`s keyed on the monster's species
tag `AIV_MM_REAL_ID`:

```
if (PLAYER_TALENT_TAKEANIMALTROPHY[TROPHY_Teeth] == TRUE)
{
    if (slf.aivar[AIV_MM_REAL_ID] == ID_WOLF)        { CreateInvItems (slf, ItAt_Teeth, 2); };
    if (slf.aivar[AIV_MM_REAL_ID] == ID_SHADOWBEAST) { CreateInvItems (slf, ItAt_Teeth, 2); };
    ...
};
```

One Shadowbeast appears under four different outer blocks (teeth, claws, fur,
horn), feeding four separate talents from one carcass.

**What we kept:** the granularity. One monster, several trophies, each behind its
own independent talent, is the thing that makes the system feel like hunting
rather than like a loot table.

**What we changed, deliberately:**

| G2 | us | why |
|---|---|---|
| two-level `if` nest, trophy type outer / species inner | one table keyed by `MonsterKind` (`trophies.ts:62`) | "what does a warg give?" should be one lookup, not fourteen greps. Adding a monster is one line, not fourteen edits |
| resolved at death (`ZS_Dead.d:122`) | resolved at plunder (`DungeonScene.vue:365`) | §4 — the talent must work on corpses already on the ground |
| `AIV_DeathInvGiven`, one bool per corpse | `Set<itemId>` per corpse (`trophies.ts:117`) | §4 — a second talent must top the carcass up without re-giving the first |
| trophies scattered across **ten** teacher NPCs (`DIA_BAU_982_Grimbald`, `DIA_SLD_811_Wolf`, `DIA_VLK_4148_Gestath`, `DIA_DJG_711_Godar`, `DIA_Addon_BDT_1072_Logan`, …) | one Armourer teaches the whole chain (`trainers.ts:75-85`) | our town is one town, not a continent. Splitting five talents across five NPCs would be scavenger-hunting, not content |
| fourteen trophy types | two (`skinning`, `hornCutting`) | fourteen types need fourteen sinks. We have one chain; teeth and claws would be vendor trash with extra steps |

**What is not from G2 at all.** The leather → armour chain is our invention.
Vanilla G2 has no craftable armour: `PLAYER_TALENT_SMITH[MAX_WEAPONS]`
(`Constants.d:1069-1071`) gates the *only* talent-gated crafting chain in the
game, and it makes weapons. Armour in G2 is bought or given by a guild, never
built. `tanning`, `hardening`, `armorCraft`, the tanning rack and the workbench
have no vanilla counterpart to be faithful to — do not go looking for one.

---

## 6. Talents and LP costs

Declared as `SkillId`s in `src/game/stats.ts:24-26`, defaulted to 0 at `:67-71`,
sold by the Armourer in `src/game/data/trainers.ts:75-85`:

| talent | LP each | tiers | total LP | gates |
|---|---|---|---|---|
| `skinning` | 2 | 1 | 2 | every `skin` / `fell` drop |
| `hornCutting` | 2 | 1 | 2 | every `monsterHorn` drop |
| `tanning` | 1 | 1 | 1 | `tanSkin` |
| `hardening` | 2 | 1 | 2 | `hardenLeather` |

Armour assembly is no longer a talent at all — see §6a.

## 6a. The nine armour patterns (recipes for LP)

The `armorCraft` tiered talent was RETIRED in favour of the Vera/Isolde model:
each armour is a `learned: true` recipe (`recipes/leather.ts`), hidden from the
CraftPanel until bought from Dorn (`TRAINERS.armorer` → `learnRecipeForLp` →
the `g2_cookbook` blob). All nine run at a **forge** station (the fire sets the
rivets and steel frames) — Dorn keeps one outside his door (`ed-forge-1`), and
the smith's forge works too. The `armorCraft` SkillId still exists in stats.ts
but nothing gates on it any more.

Teach order and prices (`ARMOR_RECIPE_OFFERS`, recipes/leather.ts) — seven at
1 LP, the second-strongest at 2, the masterwork plate at 3; the hero line is
`apprenticeOnly`:

| pattern | LP | line | output (total prot) | signature inputs |
|---|---|---|---|---|
| `craftArmorLight` | 1 | leather | `armorLeatherLight` (18) | 4× leather |
| `craftArmorMedium` | 1 | leather | `armorLeatherMedium` (28) | 6× leather + 10× ironOre |
| `craftArmorHeavy` | 1 | leather | `armorLeatherHeavy` (38) | 6× hardened + 30× ironOre |
| `craftArmorAdventLight` | 1 | adventurer | `armorAdventLight` (44) | leather + rawSteel + 2× fur |
| `craftArmorAdvent` | 1 | adventurer | `armorAdvent` (56) | hardened + rawSteel + 4× fur |
| `craftArmorAdventPro` | 1 | adventurer | `armorAdventPro` (70) | hardened + heatedSteel + 2× claw |
| `craftArmorHeroRobe` | 1 (apprentice) | hero | `armorHeroRobe` (80, magic 40) | 6× wing + 4× gem + goldOre |
| `craftArmorHeroLeather` | 2 (apprentice) | hero | `armorHeroLeather` (86, pierce 30) | 8× fur + 4× claw + heatedSteel |
| `craftArmorHeroKnight` | 3 (apprentice) | hero | `armorHeroKnight` (94) | 8× heatedSteel + 8× **scale** (bosses) |

The hero tier is one tier, three CALLINGS: the robe wards magic (mage), the
ranger leather turns arrows (bow), the knight plate meets steel. Trophy inputs
(`ittr_fur` / `ittr_claw` / `ittr_wing` / `ittr_scale`) tie the patterns back
into §2's trophy table — `ittr_scale` only drops from the Hydra and the Dragon,
so the apex plate is gated behind boss kills, not gold.

For comparison, G2 prices its trophy talents 1–5 LP by type in
`B_GetLearnCostTalent.d:128-143` (fur 5, teeth/claws/heart 3, fire tongue and the
insect parts 1). Ours sit in the same band.

---

## 7. The teacher-dialogue flow

Gothic 2 never had a "trainer" interactable. You *talked* to a person, asked "Can
you teach me something?", they *answered*, and only then did the learning menu
open. That is the flow all four town teachers now use.

`src/game/data/trainers.ts` is therefore pure data — no Vue, no component import
— shared by the DIA files that emit, the scenes that listen, and the panel that
renders. Before this split the panel owned the types and the scenes declared the
tables inline, which meant a DIA file could not name a trainer.

### The event

`trainer:open` (`src/game/events.ts:25-30`), payload `{ id: string }`, where `id`
keys `TRAINERS`. `WorldScene.vue:840-846` listens, resolves the trainer, warns and
bails on an unknown id, exits pointer lock and shows `TrainerPanel`.
`GauntletScene.vue:984-991` does the same against `GAUNTLET_TRAINERS`.

### Why the emit MUST be in `onFinished`

```ts
{
  id: 'DIA_ARMORER_TEACH', npcId, nr: 2, permanent: true,
  text: 'Can you teach me something?',
  run: (d) => {
    d.hero('DIA_ARMORER_TEACH_01', 'Can you teach me something?')
    d.npc('DIA_ARMORER_TEACH_02', 'Of course. I am a teacher of leather work …')
    d.end()
  },
  onFinished: () => { gameEvents.emit('trainer:open', { id: 'armorer' }) }
}
```

`run` executes **before a single line has played**. `runInfo`
(`dialogue.ts:170-180`) calls `def.run(...)`, which only *queues* lines into
`lineQueue`, and then calls `playNextLine()`. Emitting from `run` would pop the
learning panel over a subtitle that has not started yet.

`onFinished` fires exactly when the queue drains. `playNextLine`
(`dialogue.ts:189-231`) shifts lines while `lineQueue.length > 0`; once it is
empty it clears `currentLine` and invokes `pendingOnFinished` **before** resolving
`pendingTrade` / `pendingTravel` / `pendingEnd`. So the panel appears the moment
the Armourer stops talking, and the `d.end()` in `run` closes the conversation
behind it. This is the pattern for any future teacher — copy it, do not improvise.

(One consequence worth knowing: `onFinished` may itself queue more lines, and
`playNextLine:204` replays resolution if it did. `trainer:open` queues nothing, so
this does not apply here.)

### The interact ordering

`WorldScene.vue:489-497`: **dialogue wins.** A spot with both `dialogue:` and
`trainer:` opens the conversation; only a teacher with no dialogue authored yet
falls through to the bare `TrainerPanel`. All four town teachers have dialogue, so
that fallback is dead code for them — it exists so a half-built teacher is still
testable.

Ahead of both, two gates fire first: an armed player is told to sheathe
(`:487`) and a wanted player is told to pay their fine (`:488`).

---

## 8. Adding a new teacher

1. **`src/game/data/trainers.ts`** — add an entry to `TRAINERS`. The key is the
   id everything else agrees on. Use `cap` for `attribute`/`skill` offers (the
   teacher's own ceiling), `cost` + `maxTier` for `talent` offers.
2. **`src/game/data/dialogs/DIA_<NPC>.ts`** — export a `DialogueDef[]` with
   `const npcId = '<same id>'`. Give it an `important` greeting, a `permanent`
   teaching topic whose `run` queues the answer and calls `d.end()`, and
   `onFinished: () => { gameEvents.emit('trainer:open', { id: '<same id>' }) }`.
   Add an `nr: 999` EXIT.
3. **`src/game/data/dialogs/index.ts`** — import and spread into `NPC_DIALOGS`.
4. **`src/dream/dreamisWorld.ts`** — on the NPC's spot set both
   `dialogue: '<id>'` and `trainer: '<id>'`. All three ids must match.
5. Add the talent's display name under `dream.talents.<skillId>` in **every**
   locale (`TrainerPanel` renders `t('dream.talents.' + what)`), and the DIA's
   English text is the source — see `dialog-system.md` §3.1 for the parallel
   script.

The Armourer is the worked example: `dreamisWorld.ts:699` (`{ id: 'armorer',
dialogue: 'armorer', trainer: 'armorer', merchant: 'edgar', … }`),
`DIA_ARMORER.ts`, `trainers.ts:75-85`.

---

## 9. The stations

Both leather stations stand in the **Armoury** (building at 22,0, back wall), so
the man who teaches the trade also has the benches to work it:

| id | kind | position | prop | built at |
|---|---|---|---|---|
| `st-tanning` | `tanningRack` | 21.2, −3 | `tanningRack` (`SMITHY_PROPS`) | `dreamisWorld.ts:916` |
| `st-workbench` | `workbench` | 26.2, −3 | `workbench` (`SMITHY_PROPS`) | `dreamisWorld.ts:917` |

`addTanningRack` / `addWorkbench` (`dreamisWorld.ts:847-860`) each build the prop,
push a collider, and push a `stations` entry whose `x`/`z` is offset ~0.7 m
forward of the prop so the interact radius sits where the player stands, not
inside the mesh. Placement is deliberate and tight: the interior runs
x[16.65, 27.35] · z[−3.85, 3.85] and the seeded decor all sits at z ≥ −2.5, so the
back strip is the one place nothing else uses; both face +z to greet you from the
door without standing in it, ~6.5 m clear of the Armourer's spawn (20, 3.6) and
his `FP_STAND` post (25, 3.9).

`StationKind` (`recipes.ts:13`) gained `'tanningRack'` and `'workbench'`
alongside the existing forge/anvil/grindstone/alchemy/cauldron. The union is
duplicated by hand in the `stations` array type at `dreamisWorld.ts:82` — it is
not imported from `recipes.ts`, so **adding a station kind means editing both**.

The wiring: `world.stations` → `WorldScene.vue:594-606` registers each as an
interactable that sets `craftStation` to the station's `kind`, sets
`craftStationName` from its `nameKey`, exits pointer lock and shows `CraftPanel` →
`CraftPanel.vue:34` lists `recipesForStation(station)` and enables a row when
`canCraft(recipe, station).ok`. `craft()` (`crafting.ts:34-42`) re-checks, then
removes inputs and adds the output.

Adding a recipe to an existing station is a one-entry edit to `RECIPES`; the panel
picks it up with no further wiring.

---

## 10. Known gaps and caveats

All of these are verified in the code as it stands, not speculative.

**Persisted mobsis never gain new loot.** `defineMobsi` (`mobsi.ts:58-71`)
materializes `def.loot` only when `fresh` is passed or no persisted state exists.
Corpses pass `fresh` and are fine. World chests do not — so a save that has ever
opened `dchest-1c` will never see the pickaxe that
`dungeonWorld.ts:614` now puts in it. Merchant stock has the same shape: it lives
under `g2_merchants` and only refreshes on chapter advance
(`chapter.ts:29`, `restockMerchant` per merchant). Content added to an existing
container is invisible to existing saves. Either use a new id or bump the save
version.

**The CraftPanel gives no reason for a talent lock.** `CraftPanel.vue:35-38`
disables a row on `!canCraft(...).ok`, and `canCraft` returns `reason: 'talent'`
as readily as `reason: 'missingInputs'` — but the panel only renders the *input*
counts, colouring them red when short (`:64-66`). A player standing at the tanning
rack with 3 skins therefore sees `Animal Skin 3/3` in white and a dead button,
with nothing to explain that `tanning` is the missing piece. This is the most
likely first-contact confusion with the whole feature. The fix is to surface
`reason` in the row; it is not done.

**`availableRecipes` is a trap.** `crafting.ts:31-32` filters by inputs only and
ignores `talent` entirely, so its name promises more than it delivers. It has
exactly one caller today — `tests/game/crafting.test.ts` — and notably **not**
`CraftPanel`, which correctly uses `recipesForStation` + `canCraft`. Left as-is it
is a live footgun for the next caller who trusts the name. Either gate it on
`canCraft` or rename it to say what it does.

**`scripts/` is not type-checked.** `tsconfig.app.json` includes only `env.d.ts`
and `src/**/*`; `tsconfig.node.json` includes only the config files. Nothing in
`scripts/` is covered by `vue-tsc --build`. That is how
`scripts/gen-voice-over-todo.ts` was able to build a `DialogueApi` stub that
omitted a required member (`knowsDia`) without a compile error — a DIA calling it
would have thrown at generation time. Fixed at `gen-voice-over-todo.ts:79-83`, but
the hole that allowed it is still open: any future `DialogueApi` member will break
that recorder silently again.

**`fell` and `monsterHorn` are near-dead ends.** Neither is an input to any
recipe. They are sale goods (35g / 45g) and guild gather-bounty targets
(`guild.ts:63`). `hornCutting` costs 2 LP and unlocks, effectively, money and a
bounty. If the horn is meant to be an armour input, that recipe does not exist
yet.

**A gather bounty for `leather` is now much harder than it was.**
`GATHER_TARGETS` (`guild.ts:63`) still lists `leather`, which used to be a direct
monster drop and no longer is (`tests/game/trophies.test.ts:88-92` asserts it is
not in the table). Rolling that bounty now silently demands `skinning` (2 LP) +
`tanning` (1 LP) + 3 skins per unit. `skin` itself is not a gather target. Nobody
appears to have retuned the bounty against the new chain.

**`harvestTrophies` resets the corpse's open/unlocked state.** Passing
`fresh = true` to `defineMobsi` rewrites the whole `MobsiState`, including
`open: false`. It is benign today only because `DungeonScene.vue:365-367` calls
`tryOpenMobsi` immediately afterwards, which toggles it back open. Any future
caller of `harvestTrophies` that does not open the corpse right after will silently
close it.

**A leftover placeholder gate.** `grindBlade` (`recipes.ts:68-73`) carries
`talent: { id: 'acrobatics', min: 0 }`, commented as a placeholder smithing slot.
`min: 0` makes it a no-op — `canCraft` compares `skills[id] < 0`, which is never
true. Harmless, but it is not a gate and reads like one.

---

## 11. File map

| file | role |
|---|---|
| `src/game/data/trophies.ts` | **the trophy table** + `trophiesFor` / `hasTrophies` / `harvestTrophies` / `resetTrophyGuard` |
| `src/game/data/recipes.ts` | `StationKind`, `RecipeDef`, `tanSkin` / `hardenLeather` / `craftArmor*` |
| `src/game/data/items.ts` | `skin`, `leather`, `hardenedLeather`, `fell`, `monsterHorn`, the three armours |
| `src/game/stats.ts` | the five `SkillId`s + their zero defaults |
| `src/game/data/trainers.ts` | `TRAINERS` (incl. `armorer`), `TrainerOffer`, `trainerById` |
| `src/game/data/dialogs/DIA_ARMORER.ts` | the Armourer's script + the `trainer:open` emit |
| `src/game/events.ts` | `trainer:open` |
| `src/game/systems/crafting.ts` | `canCraft` (talent enforcement), `craft`, `availableRecipes` |
| `src/game/systems/mobsi.ts` | `defineMobsi` / `mobsiState` — the corpse container `harvestTrophies` writes through |
| `src/views/DungeonScene.vue` | `rollCorpseLoot` (death) + the `harvestTrophies` call (plunder) |
| `src/views/WorldScene.vue` | station interactables, the `trainer:open` listener, interact ordering |
| `src/components/game/CraftPanel.vue` | the station recipe list |
| `src/components/game/TrainerPanel.vue` | the learning menu |
| `src/dream/dreamisWorld.ts` | Armourer Dorn + the tanning rack + the workbench |
| `tests/game/trophies.test.ts` | talent gating, per-kind counts, the hideless list, plunder-time resolution |
| `tests/game/crafting.test.ts` | `canCraft` / `craft` / `availableRecipes` |

See `dialog-system.md` for the dialogue system itself — §3.1 there for how the
Armourer's lines get translated, §4 for how they get voiced.
