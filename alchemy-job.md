# The alchemist's job — plants, potions and permanent elixirs

Companion to [`armorer-job.md`](./armorer-job.md) (hides → leather → armour) and
[`cook-job.md`](./cook-job.md) (ingredients → dishes). All three are gathering
chains that end at a station; this one is the only chain whose end product is
**permanent**.

---

## 1. The chain

| stage | where | gate | in | out |
|---|---|---|---|---|
| gather | outskirts + dungeon floors | none | — | plants |
| eat raw | anywhere | none | 1 plant | a small top-up |
| brew | alchemy bench | none | plants + `flask` | potions |
| distil | alchemy bench | **King's Sorrel** | sorrel + tier-3 plants + `flask` | permanent elixirs |

There is deliberately **no talent gate** anywhere in this chain, unlike the
armourer's (`tanning`/`hardening`/`armorCraft`) or the cook's scroll-taught
recipes. Alchemy's gate is the *ingredient*: King's Sorrel only grows on the deep
floors, so the permanent elixirs are gated by how far down you have actually
been. That is a gate the player can see, walk to, and fail to reach — a stronger
one than an LP price, and it needs no new system.

---

## 2. The plants

Nine plants, two ascending lines plus two singletons. Values and restores are
Gothic 2's verbatim (`Constants.d:11-19,30` in the modkit) — the same source the
existing food ladder came from, so the numbers sit in a scale the game already
uses.

| id | name | tier | value | use | grows |
|---|---|---|---|---|---|
| `healPlant` | Healing Plant | 1 | 20 | +10 HP | outskirts, floors 1-3 |
| `healHerb` | Healing Herb | 2 | 40 | +20 HP | floors 3-6 |
| `healRoot` | Healing Root | 3 | 60 | +30 HP | floors 7-9 |
| `manaNettle` | Fire Nettle | 1 | 10 | +10 mana | outskirts, floors 1-3 |
| `manaHerb` | Fire Herb | 2 | 20 | +15 mana | floors 3-6 |
| `manaRoot` | Fire Root | 3 | 40 | +20 mana | floors 6-9 |
| `swiftLeaf` | Swiftleaf | — | 100 | **15 s sprint** | outskirts (×2), floors 2-6 |
| `kingsSorrel` | King's Sorrel | — | 500 | +5 HP *(a trap — see below)* | **floors 5-9 only** |
| `herb` | Meadow Herb | — | 8 | *(none)* | outskirts, floors 3, 8, 9 |

### Why the tiers are shallow
Even the best root restores 30 HP, against `potionHp`'s flat 50. That gap is the
point: a plant is something you graze while walking past, not a substitute for
carrying potions. If tier 3 out-healed a potion, potions would stop mattering and
the alchemy bench with them.

### Why mana is cheaper than health at every tier
The mana line costs 10/20/40 against health's 20/40/60 while restoring *less*
(10/15/20 vs 10/20/30). G2 prices mana low because the pool starts at **10** and
only a caster build ever grows it — a fighter who eats a Fire Root wastes most of
it. The asymmetry is deliberate, not an oversight.

### `herb` was renamed
`herb` shipped as **"Healing Herb"** in all 21 locales while having **no use
effect at all** — it is the generic filler that `brewHealing` and five cooking
recipes take. That name was both a lie and the name the real tier-2 heal plant
needed, so `herb` is now **"Meadow Herb"** (`Wiesenkraut`, `Луговая трава`, …).
Only the display string changed: the id, every recipe, and every save are
untouched.

### King's Sorrel is a trap to eat
500 gold of plant for 5 HP. That is exactly G2's `Value_Perm_Herb = 500` /
`HP_Perm_Herb = 5`, and it is deliberate: the sorrel's worth is as the base of
every permanent elixir, and a player who eats one has thrown away a permanent
stat point. It is the only plant whose sale value dwarfs its use, which is the
signal that it is *for* something.

---

## 3. The sprint plant

G2's Snapperkraut (`Use_Speed_Herb_01`) applies a `HUMANS_SPRINT.MDS` animation
overlay for `Speed_Boost = 15000` ms. We have no MDS overlays, so the equivalent
is a movement multiplier of the same duration: **×1.5 for 15 s**, which is a
clear gain without outrunning the AI's pursuit speed.

**`src/game/systems/buffs.ts`** owns it:

```ts
startSprint(ms, mult)   // start or REFRESH
speedMultiplier(): number   // 1 when inactive — call this every frame
sprintActive / sprintRemaining   // reactive, for a HUD readout
tickBuffs()   // ticks the reactive clock; call before reading the refs
clearBuffs()  // scene teardown
```

Three decisions worth knowing:

**It is not persisted.** A fifteen-second buff that survives a save/quit is a
bug: it would either tick down while the game is closed or resume at full
duration on load, and neither is what a player expects. It lives in memory and
dies with the session, like the combat controller's state. Both scenes call
`clearBuffs()` in `onUnmounted` so it cannot leak across a scene change either.

**Re-using refreshes, it does not stack.** Stacking would compound to ×2.25 on
the second plant and let a stack trivialize movement; G2's overlay likewise just
restarts. `startSprint` also clamps `mult` to `>= 1`, so a "buff" can never
become a debuff.

**The scenes MULTIPLY it into `player.moveScale`, they never assign it.** That
field is already owned by terrain — `DungeonScene`'s `tickMoveScale` rewrites it
every frame for swamp wading (`SWAMP_SLOW = 0.42`). A sprint that assigned
directly would be clobbered on the very next frame; a sprint that ignored wading
would let you run across a bog at full speed. Composing keeps both true:

```ts
engine.player.moveScale = (wading ? SWAMP_SLOW : 1) * speedMultiplier()
```

`tickMoveScale` runs **unconditionally**, not only when the floor has slow zones.
The old `tickSwampSlow` early-returned on floors without them, which would have
stranded a stale sprint factor after it expired. `WorldScene` applies the same
multiplier in its own tick, because nothing else writes `moveScale` in town.

---

## 4. Where the plants grow

Placement is the whole difficulty curve, so it is hand-authored rather than
rolled. Verified distribution (`forage` per world):

```
town  berry:10 healPlant:8  herb:4 manaNettle:5  mushroomRed:2 swiftLeaf:2
f1    healPlant:4 manaNettle:2  mushroomBrown:4 mushroomCave:4
f2    healPlant:3 manaNettle:2  mushroomBrown:7 swiftLeaf:2
f3    healPlant:4 healHerb:1 manaNettle:3 manaHerb:1 herb:10 swiftLeaf:2 …
f4    healHerb:3 manaHerb:2 swiftLeaf:1
f5    healHerb:3 manaHerb:1 kingsSorrel:2 swiftLeaf:1 …
f6    healHerb:1 manaHerb:2 manaRoot:2 kingsSorrel:2 swiftLeaf:1 …
f7    healRoot:2 manaRoot:2 kingsSorrel:2 …
f8    healRoot:2 manaRoot:2 kingsSorrel:1 …
f9    healRoot:2 manaRoot:2 kingsSorrel:2 …
```

- **The town grows tier 1 only.** The outskirts teach the two lines (red heals,
  blue restores mana) and supply the first brews, but never the better tiers —
  those are what the dungeon is *for*, and a town that sold the whole ladder
  would flatten the reason to descend.
- **King's Sorrel: 9 plants across floors 5-9, and nowhere else.** Never in the
  overworld, never on floors 1-4, never rolled. A run either finds them or does
  not.
- Floors 1-3, 7-9 place plants by hand. Floors 4-6 are procedural labyrinths and
  use the `plantKinds` / `plantCount` options on `buildLabyrinth`.

### The labyrinth pass fixed a pre-existing hole
Floors 4-6 hand out **dead-end cells** deepest-first, and the chests drain the
pool: a 7×7 with two chambers has only ~4 dead-ends, of which the hidden and
rough chests take 4. The legacy forage loop is
`Math.min(4, Math.max(0, dead.length - hidden - 2))`, which on floor 4 evaluates
to **0** — floor 4 has always grown nothing at all.

Rather than compete for that pool, `plantKinds` places plants on ordinary
**corridor cells** (the same reasoning the ore seams already use), deepest-first
and then strided so they spread. Floor 4 now yields 6 plants where it used to
yield none.

---

## 5. Brewing

All at the **`alchemy`** station (`StationKind`), which the Alchemist's bench in
town already registers. No new station kind.

| recipe | in | out |
|---|---|---|
| `brewHealing` *(existing)* | 2× `herb`, 1× `flask` | 1× `potionHp` |
| `brewMana` | 2× `manaNettle`, 1× `flask` | 1× `potionMana` |
| `brewStrongHealing` | 2× `healHerb`, 2× `healPlant`, 1× `flask` | **2×** `potionHp` |
| `brewElixirStr` | 1× `kingsSorrel`, 2× `healRoot`, 1× `flask` | 1× `elixirStr` |
| `brewElixirDex` | 1× `kingsSorrel`, 2× `swiftLeaf`, 1× `flask` | 1× `elixirDex` |
| `brewElixirHp` | 1× `kingsSorrel`, 3× `healRoot`, 2× `healHerb`, 1× `flask` | 1× `elixirHp` |
| `brewElixirMana` | 1× `kingsSorrel`, 3× `manaRoot`, 2× `manaHerb`, 1× `flask` | 1× `elixirMana` |

Brewing always beats eating: 3 `healPlant` grazed is 30 HP, the same plants in a
flask are 50. That margin is why the bench exists.

**Only `brewHealing` is known from the start.** The other six carry `learned: true`
and are **taught by Alchemist Vera for LP** — they stay hidden at the bench until
you learn them (see §9). `brewHealing` is the free starter brew every alchemist
knows, so the bench is never empty.

Each elixir takes **one King's Sorrel plus the tier-3 plant of its own school**,
so the two lines the player has been grazing all game turn out to have a second,
better use. `brewElixirDex` takes `swiftLeaf` rather than a root — dexterity is
the speed stat, and it gives the sprint plant a use beyond the sprint.

### The permanent elixirs

| id | effect | why that number |
|---|---|---|
| `elixirStr` *(existing)* | +3 strength | G2's `STR_Elixier` |
| `elixirDex` | +3 dexterity | mirrors it |
| `elixirHp` | +5 max HP | see below |
| `elixirMana` | +5 max mana | see below |

An attribute point is worth more than a point of max pool, hence +3 vs +5:
strength and dexterity feed damage tiers directly.

`elixirHp` is the **only** source of max HP besides levelling (`+12/level`, see
`progression.ts` and `cook-job.md` §3), and `elixirMana` the only way a
non-caster ever widens the mana pool — or a caster passes Konstantin's LP cap of
120. Both are +5 precisely so they stay a supplement to the level/LP curves
rather than a bypass: a brewable stat has to stay behind the curve, or brewing
becomes the only thing worth doing.

They wire up `permHpMax` and `permManaMax`, two `UseEffect` kinds that existed in
`ItemDef.ts` from the start and which **no item had ever used**.

---

## 6. Adding a plant — the checklist

1. **`src/game/data/items.ts`** — an `ItemDef` with `category: 'food'`, a
   `nourish` use (or a new effect kind), and an `icon`.
2. **`src/game/systems/forage.ts`** — add the id to `ForageKind` and a row to
   `DEF`: `{ tex, item, w, h }`. `w`/`h` are world metres — step them up if the
   plant is a higher tier, because the tiering must read from the silhouette.
3. **`src/dream/worldKit.ts`** — add the id to the `ForageKind` union there too.
   It is restated in the dream layer on purpose: that layer keeps no dependency
   on the game layer (the same convention as `DungeonVein`'s `VeinKind`), and it
   lives in the **kit** rather than in one world builder so the town and the
   dungeon can both name it without importing each other.
4. **Art** — `scripts/textures/plant-sprites.mjs` (the world cutout) and
   `scripts/textures/plant-icons.mjs` (the 16px inventory icon), then
   `node scripts/gen-textures.mjs plant`. An icon is *not* a shrunken sprite: at
   16px a whole plant is a green smudge, so the icon is the **picked sprig**.
5. **Placement** — `dreamisWorld.ts` for the outskirts, `dungeonWorld.ts` per
   floor, or `plantKinds`/`plantCount` for floors 4-6.
6. **i18n** — `dream.items.<nameKey>` in **all 21 locales**, en first.

### Adding a recipe
The recipe definitions now live **per-domain** under `src/game/data/recipes/`
(see §8.1). An alchemy brew is a row in **`src/game/data/recipes/alchemy.ts`**
(`ALCHEMY_RECIPES`) with `station: 'alchemy'` and a `dream.craft.<nameKey>` in
all 21 locales. Nothing else on the crafting side: `canCraft` is generic over the
aggregated `RECIPES`. Two extra steps if the brew should be **taught by Vera**
rather than free:

- add `learned: true` to the recipe (CraftPanel then hides it until learned), and
- add its id to `alchemyRecipeIds()` in the same file, in teach order — Vera's
  trainer table (`data/trainers.ts`) reads that list, so the recipe shows up in
  her teach modal automatically. Leave both off for a free, always-known brew
  (only `brewHealing` is free today).

---

## 7. Known gaps and caveats

- **No HUD for the sprint.** `sprintActive` / `sprintRemaining` are reactive and
  ready, but nothing renders them — the player gets 15 s of speed with no
  indication of how much is left. The refs exist precisely so this is a small
  addition; it just is not done.
- **The sprint has no sound or visual cue at all**, which makes it easy to miss
  that a plant did anything.
- **`swiftLeaf` is not on the hotbar.** Neither are any plants — `HOTBAR_SLOTS`
  is a hand-maintained list (see `cook-job.md`), and it was not extended here.
- **The alchemy bench lists every recipe you have the inputs for**, so the elixir
  recipes are invisible until you are holding a sorrel — which reads as *"there
  is nothing to distil"* rather than *"you need a King's Sorrel"*. The talent
  gate has a `needTalent` note in `CraftPanel`; the ingredient gate has no
  equivalent. Worth a follow-up.
- **Nobody sells any of the plants.** Alchemist Vera now has a bespoke DIA and
  teaches the brews (§9), but the plants themselves are still not on any stock,
  so there is no in-game way to learn that King's Sorrel matters beyond noticing
  its 500-gold price tag. That is the remaining content gap in this chain.
- **`herb`'s rename is display-only** and does not touch saves, but any external
  screenshot or wiki page calling `herb` "Healing Herb" is now stale.
- Pre-existing, unrelated, still true: `dchest-9-boss` falls through the boss
  loot branch (`cook-job.md` §9), `availableRecipes` remains talent-blind, and
  `uz.ts` has a `shoʻorva` typo in the old `stew` string.

---

## 8. File map

| file | what |
|---|---|
| `src/game/systems/buffs.ts` | the sprint timer; `speedMultiplier()` |
| `src/game/defs/ItemDef.ts` | the `sprint` `UseEffect` kind |
| `src/game/systems/useItem.ts` | `sprint` handling |
| `src/game/data/items.ts` | 9 plants, 3 new elixirs |
| `src/game/data/recipes/alchemy.ts` | the 7 `alchemy` recipes + `alchemyRecipeIds()` |
| `src/game/systems/forage.ts` | `ForageKind` + the `DEF` table |
| `src/dream/worldKit.ts` | the shared dream-layer `ForageKind` |
| `src/dream/dreamisWorld.ts` | outskirts placement (tier 1 only) |
| `src/dream/dungeonWorld.ts` | per-floor placement; `plantKinds`/`plantCount` |
| `src/views/DungeonScene.vue` | `tickMoveScale` (terrain × buffs) |
| `src/views/WorldScene.vue` | the town's `moveScale` application |
| `scripts/textures/plant-sprites.mjs` | 8 world cutouts |
| `scripts/textures/plant-icons.mjs` | 11 inventory icons |
| `tests/game/buffs.test.ts` | sprint + plant-tier tests |

### 8.1 The recipe files

`RECIPES` used to be one array in `recipes.ts`. It is now split **per domain**
under `src/game/data/recipes/`, and `recipes.ts` is a thin **index** that
concatenates the domain arrays and re-exports the same public surface
(`RECIPES`, `recipeDef`, `recipesForStation`, `StationKind`, `RecipeDef`), so
every importer keeps working unchanged.

| file | domain | stations | recipes |
|---|---|---|---|
| `recipes/types.ts` | — (shared) | — | `StationKind`, `RecipeDef` |
| `recipes/smithing.ts` | smithing | `forge` `anvil` `grindstone` | fletching salvage, ore smelting, the raw-steel → sword chain |
| `recipes/alchemy.ts` | alchemy | `alchemy` | the 7 brews + `alchemyRecipeIds()` (§9) |
| `recipes/cooking.ts` | cooking | `cauldron` | free `grillMeat`/`cookStew` + scroll-taught dishes (see `cook-job.md`) |
| `recipes/leather.ts` | leather | `tanningRack` `workbench` | tan/harden + the armour chain (see `armorer-job.md`) |
| `recipes/woodwork.ts` | woodwork | `woodwork` | stem → sticks → bolts/arrows/lockpicks |
| `recipes.ts` | — (index) | — | aggregates + re-exports; `recipeDef`, `recipesForStation` |

**To add a recipe:** drop a `RecipeDef` row into the matching domain file's
exported array (import `RecipeDef` from `./types`). It is picked up by `RECIPES`
automatically — no edit to `recipes.ts` — and the same `dream.craft.<nameKey>`
i18n rule in all 21 locales applies. For an alchemy brew that Vera should teach,
also do the two `learned` / `alchemyRecipeIds()` steps in §"Adding a recipe" above.

---

## 9. Learning brews from Alchemist Vera

The six advanced brews are `learned: true`, so they are hidden at the alchemy
bench until the player learns them. **Alchemist Vera teaches them for LP** — the
same trainer machinery the armorer and Theodor already use, wired up separately
(her dialogue, the `alchemist` trainer table, and the `recipe` trainer-offer kind
are the neighbouring agent's work; this section describes the flow the recipe
data feeds).

The flow:

1. **Talk to Vera** (the town alchemist). Her dialogue offers a **"What can you
   teach me?"** topic; when the line finishes it opens the trainer panel
   (`gameEvents.emit('trainer:open', { id: 'alchemist' })` from `onFinished`, so
   the panel appears *after* the spoken line).
2. **The teach modal** lists every learnable alchemy recipe — sourced from
   `alchemyRecipeIds()` in `recipes/alchemy.ts`, so the modal and the bench can
   never drift apart — each shown by its output name with a **"Learn (cost LP)"**
   button. Cheap brews first, permanent elixirs last (teach order).
3. **Learn for LP.** Buying spends LP and adds the recipe to the cookbook
   (`knowsRecipe(id)` becomes true); a recipe already known is disabled/hidden,
   and a purchase you cannot afford is refused.
4. **Craft at the bench.** Once learned, the recipe appears at any `alchemy`
   station (the town bench, or an editor-placed one) exactly like `brewHealing` —
   CraftPanel's `!r.learned || knowsRecipe(r.id)` filter now lets it through.

Vera stays a **merchant as well** (she still sells flasks, plants and elixirs
via her `trade` topic) — she is both merchant and trainer, like the armorer.
