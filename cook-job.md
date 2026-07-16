# The Cook's Trade — Forage → Recipe → Dish

The cooking chain: three foraged ingredients, six learnable dishes, six recipe
scrolls, a cookbook that persists, and the stoves to work it. Where the
Armourer's trade (`armorer-job.md`) gates on **talents bought with LP**, cooking
gates on **recipes read from scrolls** — a second, deliberately different kind of
lock on the same `RecipeDef` / `canCraft` / `CraftPanel` machinery.

Modelled on Gothic 2's stove MOB, with one deliberate inversion (§4) and one
outright invention (the cookbook itself).

---

## 1. The chain

| stage | where | gate | in | out |
|---|---|---|---|---|
| forage herbs | outskirts, dungeon dead-ends | — | a `herb` plant | `herb` ×1 |
| forage mushrooms | outskirts, dungeon dead-ends | — | a mushroom sprite | `mushroom` ×1 |
| forage berries | hedgerows, pinned spots | — | a `berry` bush | `berry` ×1 |
| buy grain / fruit | Bartok | gold | 4g / 5g each | `rice`, `berry` |
| get a scroll | Bartok / the `edgar` stock / a pinned chest / Cook Hedda | gold, or the dungeon | 60–200g | `recipe*` ×1 |
| learn a recipe | anywhere, from the bag | own the scroll | `recipe*` ×1 | a cookbook entry (permanent) |
| cook | any stove / the tavern oven | recipe learned | the dish's inputs | the dish ×1 |
| eat | anywhere | — | the dish | HP and/or mana |

Items: `src/game/data/items.ts:284-353` (ingredients + the old foods),
`:515-584` (the six dishes), `:585-646` (the six scrolls). Recipes:
`src/game/data/recipes.ts:100-150`. The cookbook: `src/game/systems/cookbook.ts`.

Two recipes sit outside the chain on purpose. `grillMeat` and `cookStew`
(`recipes.ts:86-99`) carry no `learned` flag and stay **free** — players could
already make them before the cookbook existed, and gating them retroactively
would take a craft away from every existing save. That constraint is written
into `cookbook.ts:11-13` and pinned by
`tests/game/cookbook.test.ts:127-130`.

---

## 2. The `nourish` effect — why it had to exist

### The problem

`UseEffect` (`src/game/defs/ItemDef.ts:37-56`) is a single tagged union, and
every restore kind before this carried exactly **one** `amount`:

```ts
| { kind: 'restoreHp'; amount: number }
| { kind: 'restoreMana'; amount: number }
```

An `ItemDef` has one `use` field, so an item could be `restoreHp` **or**
`restoreMana`, never both. The design requirement — *every mushroom replenishes
mana* — is not expressible in that shape: `mushroom` must give HP **and** mana
from one bite. Adding a second `use` field, or letting `use` be an array, would
have touched every consumer of `UseEffect`; a new kind touches only the ones that
opt in.

### The shape

```ts
| { kind: 'nourish'; hp?: number; mana?: number; hpPct?: number; manaPct?: number }
```

All four fields are optional and independent. `ItemDef.ts:40-46` documents the
contract; `useItem.ts:33-43` implements it:

```ts
const restore = (attr, maxAttr, flat, pct): number => {
  if (flat <= 0 && pct <= 0) return 0
  const max = effectiveStat(maxAttr)
  const cur = playerStats.value[attr]
  const gain = flat + Math.round((max * pct) / 100)
  const next = Math.max(cur, Math.min(max, cur + gain))
  if (next === cur) return 0
  setAttribute(attr, next)
  return next - cur
}
```

Four decisions are baked into those six lines:

- **Percentages are of the EFFECTIVE max**, not the base — `effectiveStat`
  includes equipment. A mana amulet (`equipBonus: { manaMax: 10 }`,
  `items.ts:254`) doubles a base-10 caster's ceiling, and `arcaneBroth`'s 60%
  pays out against 20, not 10. Pinned by
  `tests/game/cookbook.test.ts:215-222`.
- **Percentages are of the MAX, not the current value.** 50% at 4/40 HP restores
  20, not 2. Pinned at `:184-189`.
- **Flat and percentual STACK** — `gain` is their sum, one clamp at the end, not
  two sequential restores. Pinned at `:191-196`.
- **`Math.max(cur, …)` never drags a pool DOWN.** If `cur` already exceeds the
  effective max — unequip the mana amulet at full mana and it does — eating is a
  no-op rather than a punishment.

`useItem` calls it twice and sums (`useItem.ts:64-70`), so one bite fills both
pools and a pool that is already full does not suppress the other
(`tests/game/cookbook.test.ts:242-249`).

### The reported `amount`

`UseItemResult.amount` (`useItem.ts:23-28`) means something different for
`nourish` than for the flat kinds. For `restoreHp` it is the def's `amount`
verbatim; for `nourish` it is the **total points genuinely delivered** —
percentages resolved, clamping applied. Eat a 10-HP loaf at 38/40 and it reports
2, not 10 (`tests/game/cookbook.test.ts:198-204`). Eat at full health and it
reports 0 while still consuming the food (`:206-213`).

The `restored ?? ('amount' in use ? use.amount : undefined)` at `useItem.ts:100`
relies on `??` only falling through on `null`/`undefined` — a genuine `0` from a
full-HP nourish survives, where `||` would have silently substituted the nominal
figure.

### Why potions did NOT migrate

`potionHp` / `potionMana` deliberately stay on `restoreHp` / `restoreMana`. They
restore exactly one pool by a flat amount, which is precisely what those kinds
say; moving them to `nourish` would buy nothing and lose the sharper type. The
split is now meaningful rather than historical: **`nourish` is the food kind,
`restoreHp`/`restoreMana` are the potion kinds.** Keep it that way — the
distinction is doing work.

---

## 3. The ladder — every food, and why its numbers are those numbers

### The baseline you are balancing against

| stat | base | how it grows | ceiling |
|---|---|---|---|
| `hpMax` | 40 (`stats.ts:46`) | **+12 per level**, automatically (`progression.ts:34`) | uncapped |
| `manaMax` | 10 (`stats.ts:48`) | trained with LP, 1 point at a time (`trainers.ts:69`) | 120 |

A character starts at **level 0** (`stats.ts:51`), so:

```
hpMax = 40 + 12 × level        // level 5 → 100, level 10 → 160, level 20 → 280
```

Nothing caps it. `manaMax`, by contrast, is capped at 120 by the best trainer's
`cap` and costs LP every point of the way.

`potionHp` and `potionMana` sit at a flat 50 — that is the number every dish is
measured against.

The two maxima grow in completely different ways, and that difference is what the
percentual dishes are built on. `hpMax` rises **on its own**, as a reward for
playing: `grantXp` (`progression.ts:40-62`) adds `HP_PER_LEVEL * levels` to
`hpMax` on any level gain and heals current HP by the same amount, clamped to the
new max. `manaMax` rises **only if you spend LP on it** — a caster's deliberate
investment, and a pure fighter may end the game at 10.

`HP_PER_LEVEL = 12` (`progression.ts:34`) is G2's own constant
(`AI_Constants.d:524`), applied exactly as `B_GivePlayerXP.d:26-27` does: raise
the ceiling and the current pool together, so a level-up never leaves you standing
further from full than you were. The clamp guards a stale save already sitting
above max. Four tests in `tests/game/progression.test.ts` pin it — a single level,
multi-level stacking, the clamp, and that no level-up changes nothing.

### Ingredients

| item | value | use | source |
|---|---|---|---|
| `meat` | 6 | `nourish` hp 12 | animal corpses (`rollCorpseLoot`) |
| `mushroom` | 4 | `nourish` hp 8, **mana 3** | forage — all three mushroom kinds |
| `herb` | 8 | — (alchemy + cooking input) | forage |
| `berry` | 5 | `nourish` hp 2, **mana 2** | forage (pinned bushes) + Bartok |
| `rice` | 4 | — (input only, never eaten) | **Bartok only** — farmed, not foraged |
| `apple` | 8 | `nourish` hp 3 | shops |

`mushroom` is the load-bearing one. All three forage kinds — `mushroomBrown`,
`mushroomRed`, `mushroomCave` — map to the single `mushroom` item
(`forage.ts:17-19`), so its `mana: 3` is what makes "every mushroom replenishes
mana" true everywhere in the game without touching the forage table.

`rice` is priced at 4 — between `mushroom` (4) and `apple` (8) — as a staple that
undercuts fruit. It is shop-only by design: it is the one ingredient you cannot
forage, so every recipe using it keeps a thread back to town.

### The dishes

The pre-existing ladder is Gothic-2-derived: apple 3 → bread 10 → meat 12 →
grilled 26 → stew 40, potions flat 50. Every dish is worth more gold than the sum
of its inputs, or cooking would be a loss.

| dish | value | inputs (cost) | restores | notes |
|---|---|---|---|---|
| `grilledMeat` | 12 | meat (6) | hp 26 | **free** recipe |
| `stew` | 30 | meat ×2 (12) | hp 40 | **free** recipe |
| `riceBread` | 26 | rice ×2 + herb (16) | hp 22 | beats plain bread (10), under the meat dishes |
| `fruitSalad` | 34 | apple ×2 + berry ×2 (26) | hp 12, mana 12 | fruit → balanced, not a heal |
| `mushroomStew` | 40 | mushroom ×3 + herb (20) | hp 25, mana 15 | stew's 40 total, split across both bars |
| `meatHangover` | 55 | meat ×3 + rice + herb (30) | **hp 60** | the best flat heal in the game |
| `heartyRoast` | 120 | grilledMeat ×2 + rice + herb ×2 (44) | **hpPct 40** | percentual |
| `arcaneBroth` | 140 | mushroom ×4 + berry ×2 + herb ×2 (42) | hp 10, **manaPct 60** | percentual |

### Why the percentual dishes are rare and expensive

A flat dish is worth the same at level 1 and level 40. A percentual dish is a
**multiplier on your own progression** — it is the only food that grows with you,
so it converts levels earned and LP spent into healing.

| dish | at the start | later | vs. the flat 50 potion |
|---|---|---|---|
| `heartyRoast` (`hpPct: 40`) | 16 (level 0, hpMax 40) | 54 at level 8 (hpMax 136); **64** at level 10 (hpMax 160); keeps climbing | overtakes it at level 8 (hpMax > 125) |
| `arcaneBroth` (`manaPct: 60`) | 6 (manaMax 10) | **72** at a trained manaMax 120 | overtakes it at manaMax 84 |

Both start **worse** than a potion and both end well clear of it. That inversion
is the design: they are priced at ≈3× a flat dish (120/140 against 26–55), their
scrolls cost 180/200, and those scrolls are the **boss** rewards of floors 6 and 7
(§6) precisely because a player who has fought that deep is exactly the player
whose maxima have grown enough to cash them in. Find the roast scroll early and it
is a curiosity; find it on schedule and it is the best sustain in the game. They
must stay a treat, not a staple.

The two dishes get there by different routes, which is why both exist.
`heartyRoast` scales on `hpMax`, which every player accrues just by levelling —
it is the fighter's payoff and needs no investment. `arcaneBroth` scales on
`manaMax`, which **only** rises if you spend LP on it — it is the caster's payoff,
worthless to a pure fighter who left manaMax at 10, and the strongest single
restore in the game for someone who capped it. One dish rewards playing; the other
rewards a build.

They end differently, too, and this is worth knowing before tuning either.
`arcaneBroth` **tops out**: manaMax is capped at 120, so 72 is the most it will
ever restore, and every point of it was bought with LP. `heartyRoast` has **no
ceiling** — `hpMax` is uncapped and grows forever, so the roast is 112 HP at level
20 and keeps going. It is the only restore in the game with an unbounded value, and
it is unbounded by accident rather than intent: nothing decided that `hpMax` should
grow without limit, it simply has no cap to hit. That is fine at the levels the
game is actually played at, and would be the first thing to revisit if the level
ceiling ever moved.

This reasoning is only true because `hpMax` grows. It did not always: before
`grantXp` granted HP, `hpMax` was pinned at 40 for the whole run and
`heartyRoast`'s 40% was a permanent 16 HP — a disguised flat heal, strictly worse
than free-recipe `stew` (40) despite a 180g boss scroll. `progression.ts:29-32`
carries the warning so nobody re-breaks it.

### The deliberate quirk: food that out-heals a potion

`meatHangover` restores **60 HP** — more than `stew` (40) and more than
`potionHp` (**50**). Food beating the healing potion is intentional, and it is
paid for three ways:

1. the **scroll** is a floor-4 dungeon find, or 90g from Cook Hedda as a fallback
   (§6),
2. the **inputs** cost 3 raw meat per serving, which means three kills,
3. it needs a **stove**, so you cannot brew one mid-fight the way you drink a
   potion.

A potion is portable panic; a hangover cure is preparation.

The edge sharpens as you level, which is the opposite of how it first reads. At
the starting hpMax of 40 both the 60-HP dish and the 50-HP potion overheal from
empty, so the extra 10 is wasted and the dish's only real advantage is its sale
value (55g against the potion's 25g). By level 2 (hpMax 64) the full 60 lands and
the dish is genuinely 10 HP clear of the potion, for good. Unlike `heartyRoast` it
does not keep scaling — it just stops wasting.

### The quick keys

`HOTBAR_SLOTS` (`hotbar.ts:18-23`) is a per-slot **preference list**: F1–F4 consume
the **first id the player actually carries** (`hotbarItem`, `:27-31`), so ordering
each list cheap/expendable → valuable is what makes one key mean "use the worst
thing that will do".

| key | list | intent |
|---|---|---|
| F1 | `apple`, `berry`, `bread`, `mushroom`, `meat`, `riceBread`, `grilledMeat`, `stew` | food — burn foraged scraps before cooked meals |
| F2 | `potionHp` | healing potion |
| F3 | `potionMana`, `fruitSalad`, `mushroomStew` | mana — potion first, then the mana dishes |
| F4 | `meatHangover`, `stew`, `meat`, `potionHp` | hearty heal — the biggest flat heal first |

F4 is the one that inverts the ordering rule, deliberately. It is the panic key, so
it leads with `meatHangover` (60 HP, the biggest flat heal in the game) and falls
back down the ladder — you press it because you need the most healing available,
not the cheapest.

**`heartyRoast` and `arcaneBroth` are deliberately excluded from every slot**
(`hotbar.ts:11-17`). They are the boss-scroll dishes, and on a preference list a
rare item is consumed the moment you run out of common ones — a quick key that
silently burns your best item is a trap, not a convenience. They stay deliberate
inventory choices. Note this also protects them from their own scaling: the dishes
worth the most at high level are exactly the ones you least want spent by reflex.

---

## 4. The cookbook

### What it is

`src/game/systems/cookbook.ts` is a pure state module in the mould of `mining.ts`
/ `mobsi.ts` — a persisted `ref<string[]>` of learned recipe ids and three
functions over it. No Vue components, no toasts, no item knowledge: the scroll's
feedback lives in `InventoryPanel`, the filtering in `CraftPanel`.

| export | line | role |
|---|---|---|
| `knownRecipes` | `:27` | the ref — recipe ids the player knows. Persisted |
| `knowsRecipe(id)` | `:33` | membership test |
| `learnRecipe(id)` | `:37-42` | teach it; **`false` when already known** |
| `reloadCookbook()` | `:44-46` | re-read the blob (quick-load / hydration) |
| `__resetCookbook()` | `:49-52` | test/debug helper |

`learnRecipe` returning `false` on a duplicate is the whole contract that keeps
the scroll intact — see below.

### Why this is the inversion of Gothic 2

Gothic 2's stove is a MOB with a **fixed, always-available** recipe list. Walk up
to any cooking MOB in the game and every dish it can make is already yours; there
is no cooking talent, no cookbook, and `PLAYER_TALENT_SMITH` gates smithing
only. Cooking in G2 is scenery with a payout.

We made cooking a **learned craft** instead, because a station that offers
everything from minute one is a vending machine rather than content. The cookbook
is our invention with no vanilla counterpart — do not go looking for one.

### Persistence

One record under `g2_cookbook` (`src/keys.ts:59`), a flat array of ids. Learned is
forever and there is no per-recipe state beyond membership, so the array **is**
the whole model — no versioning, no migration.

`load()` (`cookbook.ts:21-24`) defends the read twice: `Array.isArray` against a
non-array blob, then a `typeof === 'string'` filter against junk entries. A
corrupted `g2_cookbook` degrades to "knows nothing", never throws.

### The `reloadAllGameSystems` registration — the bug this prevents

`reloadCookbook` is registered in `persistence.ts:32`, inside
`reloadAllGameSystems()` (`:25-38`). This is not boilerplate, and it is the single
easiest thing to forget when adding a persisted system.

A system that persists but is **missing** from that list looks completely healthy
until F9. `quickLoad` (`persistence.ts:51-61`) restores the snapshot into the blob
and then calls `reloadAllGameSystems()` to re-hydrate every in-memory ref from it.
A system absent from that call has its blob rolled back while its `ref` keeps the
**newer** value — so a player who quick-saves, reads a scroll, then quick-loads
would still know the recipe, and the mismatch would survive into the next real
save. Silent, stateful, and very hard to trace back.

`tests/game/cookbook.test.ts:157-163` exists purely to pin the registration:

```ts
it('quick-load rolls the cookbook back to the snapshot (reloadAllGameSystems registration)', () => {
  quickSave()                          // snapshot: nothing learned
  learnRecipe(TEST_RECIPE)
  expect(quickLoad()).toBe(true)
  expect(knowsRecipe(TEST_RECIPE)).toBe(false)
})
```

Delete the line in `persistence.ts` and that test — not any cookbook test — is
what fails.

### Reading a scroll

`useItem.ts:71-73`:

```ts
case 'learnRecipe':
  // the scroll survives a re-read: only a NEW recipe consumes it
  if (!learnRecipe(use.recipeId)) return { ok: false, reason: 'alreadyKnown' }
  break
```

The early `return` is the point. It fires **before** the `consumed` block at
`:95-96`, so a scroll for a recipe you already know is not spent — it stays in
the bag, still sellable, because nothing was delivered for it. A consumable that
charges you for a no-op is a bug report waiting to happen, and a duplicate scroll
is dead weight the player should be able to recover value from.

`InventoryPanel.vue:136-141` is the other half: `alreadyKnown` is the one
`useItem` failure the player is actively told about, because the outcome
("nothing happened, and you still have the scroll") is otherwise indistinguishable
from a broken click.

On success, `InventoryPanel.vue:143-145` names the recipe rather than the scroll —
`t('dream.craft.learnedRecipe', { recipe: … })` resolves the *recipe's* nameKey,
so "Learned: Cook a meat hangover" rather than "Learned: Recipe: Meat Hangover".

---

## 5. The two gates, and the deliberate asymmetry

`canCraft` (`crafting.ts:20-32`) checks four things, and **the order is load-bearing**:

```ts
if (recipe.station !== station) return { ok: false, reason: 'wrongStation' }
if (recipe.learned && !knowsRecipe(recipe.id)) return { ok: false, reason: 'notLearned' }
if (recipe.talent && playerStats.value.skills[recipe.talent.id] < recipe.talent.min) {
  return { ok: false, reason: 'talent' }
}
for (const inp of recipe.inputs) {
  if (countOf(inp.id) < inp.count) return { ok: false, reason: 'missingInputs' }
}
```

`notLearned` is checked **before** `talent` and **before** `missingInputs`. An
unknown recipe must never report `missingInputs`, because that reason names the
shopping list — it would leak the contents of a recipe the player has not found.
`tests/game/cookbook.test.ts:123-125` pins exactly that ordering.

### Hidden vs greyed — and why they differ

`CraftPanel.vue:43-45` **removes** unlearned recipes from the list entirely:

```ts
const recipes = computed(() =>
  props.station ? recipesForStation(props.station).filter((r) => !r.learned || knowsRecipe(r.id)) : []
)
```

but a **talent**-locked recipe is *shown*, greyed, with a "Requires X" note
(`:56-63`). The asymmetry is deliberate, and the docblock at `:35-42` gives the
reasoning:

> a locked talent is shown greyed with a "Requires X" note because the player
> knows the craft exists and needs a goal; an unlearned recipe is a **secret** —
> listing it would spoil a scroll they haven't found.

The two locks are different *kinds* of thing. A talent is a **known, purchasable
goal**: the Armourer stands in town telling you `tanning` exists and costs 1 LP,
so a greyed row with its name is a signpost. A recipe is **content you have not
discovered**: rendering `heartyRoast` greyed at every stove from minute one
announces both that the dish exists and what it needs, and turns finding the
floor-7 boss scroll into paperwork.

There is a second, structural benefit the docblock names: hiding them here keeps
`blockedBy` honest. Every lookup in `CraftPanel` goes through `recipes`, so an
unlearned recipe **cannot be found** by `craftable()` or `blockedBy()` — they
return `false`/`null` by absence rather than by a special case. The `notLearned`
branch in `canCraft` is therefore unreachable *from the panel*; it is the
model-side backstop for every other caller, and `crafting.ts:22-23` says so.

`blockedBy` also appends the tier for tiered talents (`:62`), so the medium armour
row reads "Requires Armourer 2" rather than a bare talent name. No cooking recipe
has a `talent`, so this path is the Armourer's; cooking and leatherwork share the
panel and each exercises one gate.

---

## 6. Where each scroll comes from

| scroll | teaches | value | primary source | fallback |
|---|---|---|---|---|
| `recipeRiceBread` | `bakeRiceBread` | 60 | **Bartok** (`merchants.ts:86`) | — |
| `recipeFruitSalad` | `makeFruitSalad` | 70 | **Bartok** (`merchants.ts:87`) | — |
| `recipeMushroomStew` | `cookMushroomStew` | 80 | **`edgar` stock** (`merchants.ts:46`) | — |
| `recipeMeatHangover` | `cookMeatHangover` | 90 | `dchest-4-h0` — hidden chest, floor 4 | **Cook Hedda**, 90g |
| `recipeArcaneBroth` | `brewArcaneBroth` | 200 | `dchest-6-boss` — Spore Colossus | **Cook Hedda**, 200g |
| `recipeHeartyRoast` | `cookHeartyRoast` | 180 | `dchest-7-boss` — Molten Colossus | **Cook Hedda**, 180g |

### The disjointness rule, and why it was deliberately broken

The original rule was that no scroll is ever both buyable and lootable — *"a shop
you can loot around is a pointless shop"*. The reasoning was sound as far as it
went. A scroll is spent on first read (§4) and a second copy is **dead weight**, so
a scroll available from two sources means one acquisition is always wasted: buy it
and the chest pays you 90g of vendor trash; loot it and the shop entry was noise.

The three **shop-sold** scrolls still obey it. The three **dungeon** scrolls no
longer do, because the rule collided with something worse.

Chest loot materializes **exactly once** (§9): `defineMobsi` is called without
`fresh`, so a chest that already has persisted state never receives newly-added
loot. Combined with single-sourcing, that meant any save which had opened
`dchest-4-h0`, `dchest-6-boss` or `dchest-7-boss` before this system existed could
**never** learn `cookMeatHangover`, `brewArcaneBroth` or `cookHeartyRoast`. Not
"had to work harder for it" — the content was simply deleted from that save, with
no in-game signal that it had ever existed.

So the rule was inverted where it mattered: **single-sourced content that can be
permanently missed is worse than a redundant source.** A duplicate scroll costs a
player 90g of vendor trash; an unreachable recipe costs them the dish forever. Cook
Hedda (`merchants.ts:99-112`) now sells all three at **full price** — 90/180/200g,
no discount, no markup — while the boss chest stays the free find.

The pricing is what keeps the original rule's intent alive. Hedda is a **safety
net, not a source**: paying 180g for a roast recipe you could have taken off the
Molten Colossus is a real cost, so the chest remains the reward and the shop
remains the consolation.

Both ends of the exception document themselves, deliberately — `merchants.ts:90-98`
at Hedda's definition and `DungeonScene.vue:571-584` at `RECIPE_CHESTS`. The
inconsistency is the kind that reads like an oversight, so each side names the
other and points here; the next person to spot it finds the reason instead of
"fixing" it back into deleted content.

Note the redundancy is one-directional and deliberate: the three shop scrolls are
**not** also in chests. There is no missability problem to solve there — a
merchant's stock is re-materialized for any save that has never traded with him,
and refreshed for everyone on chapter advance.

### Why these merchants

Scroll pricing is ≈2× a single serving of its dish (`items.ts:586-590`) — you buy
the recipe once and cook it forever, so the scroll must never be the cheap route
to one meal.

`recipeRiceBread` and `recipeFruitSalad` are everyday provisioning, so they sit
with Bartok, who also carries the `rice` and `berry` to cook them
(`merchants.ts:84-85`). `recipeMushroomStew` is a herbalist's dish and sits in the
`edgar` stock instead.

One thing to know about that: **`edgar` is a shared stock id**, not a person. Four
NPCs trade from it — Armourer Dorn (`dreamisWorld.ts:716`), Alchemist Vera
(`:717`), Isolde the fine-trader (`:1305`) and Furrier Rurik (`:1306`). Since
`g2_merchants` is keyed by merchant **id**, all four share one shelf: buy the
scroll from Vera and it is gone from Dorn's too. That is coherent (there is only
one scroll) but the comment at `merchants.ts:42-45` lists only three of the four
NPCs and omits Dorn.

`cook` is the opposite — a stock id with exactly **one** NPC behind it (Cook
Hedda, §8), which is why it can carry the deep scrolls without them appearing on
three other counters across town.

| `cook` (`merchants.ts:99-112`) | |
|---|---|
| `gold` | 260 — the smallest purse in town; she is a cook, not a bank |
| `wontBuy` | `melee`, `ranged`, `ammo`, `armor`, `rune`, `magic` |
| stock | the three deep scrolls ×1 at full price, `stew` ×2, `bread` ×4, `herb` ×6 |

`wontBuy` is a **blocklist of categories**, so leaving `potion`, `food`, `docs` and
`misc` off it is what lets her buy food and ingredients. That is the point of the
list: she is a fence for nothing. Sell her your looted swords and she declines —
`smith` does the same with potions and food (`merchants.ts:55`), following G2's
blacksmiths. Her 260g purse means a player cannot use the kitchen to launder a
dungeon's worth of hardware, which matters because she is the only merchant whose
counter sits inside a building the player has free run of.

Her `herb` ×6 is quietly load-bearing: `herb` is a forage-only ingredient and
appears in **four** of the six recipes, so a cook who has stripped the outskirts
has somewhere to top up standing at the stove.

One vestige: `MerchantDef.nameKey` is never read. `startTrade(merchantId,
merchantName)` (`trade.ts:218`) takes the display name as an argument, and
`WorldScene.vue:510` passes the world spot's `name` — "Cook Hedda" — so
`nameKey: 'cook'` on the def needs no locale key and resolves nothing. It is
consistent with the other three defs, which are equally unread.

### The pinned chests

`RECIPE_CHESTS` (`DungeonScene.vue:585-595`) is a `Record<chestId, itemId>` — the
scrolls are **pinned, not rolled**:

```ts
const RECIPE_CHESTS: Readonly<Record<string, string>> = {
  'dchest-4-h0': 'recipeMeatHangover',
  'dchest-6-boss': 'recipeArcaneBroth',
  'dchest-7-boss': 'recipeHeartyRoast'
}
```

Pinning buys three things. A scroll becomes a **landmark find** you cannot miss
and cannot farm; the ladder of recipes maps onto the **depth** of the dungeon; and
because the lookup never draws from `rng` (`:597-598`), every pre-existing roll in
the function stays byte-identical — adding the scrolls did not reshuffle a single
existing chest.

Both branches append after their rolls (`:616` for bosses, `:630` for ordinary and
hidden chests), so the scroll is additive to whatever the chest already paid.

All three ids are real. `dchest-7-boss` is declared directly
(`dungeonWorld.ts:1126`); floors 4–6 are procedural labyrinths whose chests are
generated from a `chestPrefix` — `${prefix}-h${h}` for the two hidden dead-end
chests (`dungeonWorld.ts:942`) and `${prefix}-boss` for the boss hall
(`:991`). Floor 4 sets `chestPrefix: 'dchest-4'` (`:1005`) and floor 6
`'dchest-6'` with `bossKind: 'sporeColossus'` (`:1035-1037`), so `dchest-4-h0` and
`dchest-6-boss` both exist. Floor 4 has **no** `bossKind`, which is why its scroll
is pinned to a hidden chest rather than a boss.

Thematically each scroll is the floor's own dish: the mushroom brew from the
Mycelium Deeps' boss, the roast from the Caldera's fire floor.

---

## 7. Stations — why cooking has no `'stove'` kind

Cooking runs on the **existing `'cauldron'` StationKind** (`recipes.ts:13`). No
new kind was added, and that is the decision, not an oversight.

A `'stove'` kind would have to be either a duplicate of `'cauldron'` (two names,
one recipe list — then every new dish must be added twice, or `recipesForStation`
must special-case them) or a genuine split of the recipe list across two stations.
The split is worse: the town has **five stoves and one oven**, so whichever kind
lost the recipes would leave five or six props that open an empty panel reading
"nothing to craft". One kind, six props, one list.

Two different paths reach it:

| prop | id | how it registers | built at |
|---|---|---|---|
| stove ×5 | `stove-barracks`, `stove-trader`, `stove-mayor`, `stove-guild`, `stove-farmhouse` | `world.stoves` → hard-coded `'cauldron'` | `dreamisWorld.ts:914, 917, 920, 940, 1455` |
| tavern oven | `st-oven` | `world.stations` with `kind: 'cauldron'` | `dreamisWorld.ts:936` |

`addStove` (`dreamisWorld.ts:790-797`) builds the masonry body, cooktop, chimney
and firebox, then pushes to the **`stoves`** array (`:796`) — a separate
`Array<{ id, x, z }>` with no `kind` at all (`:77-78`). `addOven`
(`:845-853`) pushes to **`stations`** with `kind: 'cauldron'` and
`nameKey: 'dream.craft.cauldron'` (`:852`).

Both offset the interact spot ~0.75–0.85 m in front of the prop's face so the
player stands where a cook would, not inside the mesh.

`WorldScene.vue` closes the loop from both sides. Stations
(`:594-606`) set `craftStation.value = st.kind`; stoves (`:609-621`) hard-code it:

```ts
onInteract: () => {
  craftStation.value = 'cauldron'
  craftStationName.value = t('dream.town.stove')
  showCraft.value = true
  if (document.pointerLockElement) document.exitPointerLock()
}
```

Both then reach `CraftPanel` (`WorldScene.vue:1137`), which lists
`recipesForStation('cauldron')` minus the unlearned. **Adding a dish is a
one-entry edit to `RECIPES`; all six props pick it up with no further wiring.**

Two structural notes carried over from `armorer-job.md` §9: the `StationKind`
union is duplicated by hand in the `stations` array type at `dreamisWorld.ts:82`
rather than imported from `recipes.ts`, so a new kind means editing both — one
more reason not to have added `'stove'`. And `stoves` being its own array (rather
than `stations` entries with `kind: 'cauldron'`) is why the stove label is
hard-coded in the scene instead of carried as a `nameKey`.

---

## 8. Cook Hedda and the guild kitchen

The town had a kitchen nook in the Adventurers' Guild and nobody working it.

| what | value | where |
|---|---|---|
| NPC | `guild-cook`, "Cook Hedda", `kind: 'citizen'` | `dreamisWorld.ts:1293` |
| spawn | 8.4, −39.95 | `:1293` |
| stove | `stove-guild` at 8.4, −40.9, front +z | `:940` |
| freepoint | `['COOK', 8.4, -39.95, 0, 'GUILD', [[14, -40]]]` | `:168` |
| routine | `cookRoutine()` | `:250-255` |
| work state | `ZS_Cook` = `makeRoutineState('ZS_Cook', 'work')` | `ai/states.ts:48` |
| **merchant** | `merchant: 'cook'` — the deep-scroll safety net (§6) | `:1293` |
| **dialogue** | `town-merchant` | `:1293` |

### Why her dialogue had to change

She shipped as `dialogue: 'town-citizen'` and could not trade. Trade is not
reached from the interactable — it is reached **through the conversation**, from a
topic with `trade: true` that calls `api.trade()`. The `trader` factory
(`townDialogues.ts:26-36`) has one:

```ts
{
  id: `${npcId}-trade`, npcId, nr: 2, permanent: true, trade: true,
  descriptionKey: 'town.tradeChoice',
  run: (api) => { api.say('npc', 'town.tradeLine'); api.trade() }
}
```

The `citizen` factory has no trade topic at all. `WorldScene.vue:510` does wire
`onTrade: spot.merchant ? () => startTrade(spot.merchant!, spot.name) : undefined`
— but that callback is handed **to the dialogue**, so a spot with `merchant:` and a
citizen script offers a trade that nothing can ever invoke. Giving her
`merchant: 'cook'` without also moving her to `town-merchant` would have shipped a
merchant with an unreachable shop and no error anywhere.

This is worth internalising for any future merchant: **`merchant:` on the spot is
necessary but not sufficient.** The spot's `dialogue:` must name a script that
actually has a trade topic.

### The routine

```ts
const cookRoutine = (): RoutineEntry[] => [
  r(5, 12, WORK, 'GUILD', 'COOK'),   // morning service
  r(12, 13, SIT,  'GUILD', 'EAT'),   // her own midday meal
  r(13, 21, WORK, 'GUILD', 'COOK'),  // afternoon + evening service
  r(21, 5,  SIT,  'GUILD', 'EAT')    // the night block
]
```

She **never leaves the hall** — the guild feeds itself, so unlike the
`shopRoutine` archetype she needs no night trek to the inn, and the 21→5 block
parks her at a table rather than a bed. Her meal blocks use the two spare `GUILD`
`EAT` seats; `adventurer-1` and `adventurer-2` hold the other two around the clock
(`:1283-1284`).

Now that she trades, that routine doubles as her shop hours — and it is a better
one than any shopkeeper's. `shopRoutine` NPCs leave their counters to eat and sleep
elsewhere; Hedda is in the hall **all 24 hours**, so the deep-scroll safety net is
never closed. A player who discovers at 3am that they can never loot the roast
scroll does not have to wait until morning to fix it.

`WORK` is `ZS_Cook` (`:203`), which `makeRoutineState` binds to the `'work'`
animation — the same state the smith and the artisans use. It is a routine state
like any other: claim the freepoint matching `fpPrefix` near waypoint `wp`, walk
there, play the anim, release on exit (`ai/states.ts:20-24`).

### The freepoint placement

`FP_COOK` is the fussiest spot in the file and `dreamisWorld.ts:161-167` explains
why. It stands at the **front** of the stove's firebox (body x[7.85, 8.95] ·
z[−41.35, −40.45], facing +z) at yaw 0, 0.5 m off the stove face. The agent radius
is 0.3, leaving 0.2 m clear, so she is never ejected off her own post — the
failure mode the older `FP_STAND`s hit by sitting flush against geometry. It is
1.75 m off the hall's south wall and 2.2 m from the alchemy bench, genuinely
inside the room, and reachable down the clear z≈−40 lane from the door approach
point (14, −40).

She **spawns on her freepoint** (`:1293` x/z equal `:168` x/z), so her first
routine hop is a no-op and she is cooking the instant the world loads rather than
walking in from a default post.

`stove-guild` is the same interactable the player cooks at — she is not decorative
geometry standing beside a separate prop.

---

## 9. Known gaps and caveats

All verified against the code as it stands, not speculative.

### `hpMax` has exactly one source, and it is load-bearing

Not a bug — a fragility worth knowing before touching `progression.ts`.

`hpMax` grows **only** in `grantXp` (`progression.ts:54-60`). It is:

- **not trainable** — `TrainableAttribute` is `'strength' | 'dexterity' | 'manaMax'`
  (`progression.ts:19`); no trainer offers it (`trainers.ts`),
- **not raised by any item** — the `permHpMax` `UseEffect` kind exists
  (`ItemDef.ts:53`) but **no item in `items.ts` uses it**,
- **not granted by equipment** — the only three `equipBonus` entries in the game
  are `strength: 5`, `dexterity: 5` and `manaMax: 10` (`items.ts:236, 245, 254`).

So the four lines in `grantXp` are the sole reason `heartyRoast` is a percentual
dish rather than a disguised flat 16-HP heal, and the sole reason `meatHangover`'s
60 HP ever lands un-wasted (§3). They shipped late — the design doc called for
level-up HP at `gothic2-implementation-plan.md:524` and G2 does it in
`B_GivePlayerXP.d:26-27`, but `grantXp` granted only XP, level and LP until the
cooking work surfaced the consequence downstream.

`progression.ts:29-32` carries the warning and `tests/game/progression.test.ts`
pins the behaviour four ways. Remove or weaken that grant and nothing in
`progression.ts` looks wrong — a **dish's** balance silently breaks instead. That
is the coupling to remember: HP-percentual food is downstream of the XP curve.

If `hpMax` ever gains a second source, `permHpMax` is already implemented and
wants only an item.

### `dchest-9-boss` pays less than floor 6 — pre-existing, unrelated to cooking

`rollDungeonLoot`'s boss branch (`DungeonScene.vue:602-618`) identifies floors by
substring, and tests **only** `-8-`, `-7-` and `-6-`:

```ts
const f8 = id.includes('-8-')
const f7 = id.includes('-7-')
const f6 = id.includes('-6-')
const deep = f7 || f8
```

`dchest-9-boss` exists (`dungeonWorld.ts:1444`) and matches none of them, so it
falls through to the `else` of every ternary and collects the **shallowest**
reward tier: one `elixirStr` instead of both stat items, `240 + rng*200` gold, and
2 `potionHp`. Floor 6's boss pays `tabletDex`, 360 + rng*200 gold and 3 potions.
**The deepest boss in the game pays strictly less than the one three floors
above it.**

The comments have drifted with the code: `:600` still says "BOSS reward (floor 5,
guarded by the Abyssal Titan)" and `:603` calls floor 8 "the deepest of all",
which was true before floor 9 shipped. Predates the cooking work and is untouched
by it, but it is real. A `f9` term, or better a parsed floor number rather than
substring matching, fixes it.

### Content added to an already-persisted container is invisible to old saves

This bites cooking in two places.

**Chests — still true, now survivable.** `setupContentEntities`
(`DungeonScene.vue:767`) calls `defineMobsi` **without** `fresh`, so `def.loot` is
materialized only when no persisted state exists. A save that has ever opened
`dchest-4-h0`, `dchest-6-boss` or `dchest-7-boss` will **never** receive its recipe
scroll. This is the same mechanism `armorer-job.md` §10 flags for the `dchest-1c`
pickaxe.

The underlying staleness is **unfixed** — those saves still get nothing from those
chests. What changed is the blast radius: Cook Hedda now sells all three scrolls
(§6), so the affected player pays 90/180/200g instead of losing the dish forever.
The bug became a tax rather than a deletion, which is the right trade when the
alternative is a save-version bump, but it is a mitigation and not a repair.

**Any future content added to an existing chest has no such backstop.** Either give
it a new chest id, ship a merchant fallback the way the scrolls did, or bump the
save version. Do not assume the next case is as recoverable as this one was.

**Merchant stock — still true, and it applies to the three shop scrolls.**
`ensureStock` (`trade.ts:32-39`) materializes from the def only when
`store.value[merchantId]` is absent, and the store persists under `g2_merchants`.
The only refresh is `restockMerchant` (`:66-73`), called per merchant from
`advanceChapter` (`chapter.ts:29`). So a save that has ever traded with Bartok or
any `edgar` NPC will not see `recipeRiceBread`, `recipeFruitSalad`,
`recipeMushroomStew`, `rice` or `berry` until it advances a chapter.

This is milder than the chest case — a chapter advance repairs it, and nothing is
lost permanently — but it is the same root cause and it is untouched.

**Why Hedda escapes it, and why that is the reusable trick.** `cook` is a *new*
merchant id, so no save has a persisted `store.value['cook']`. `ensureStock`
therefore materializes her shelf from the def on first access, for **every** save,
old or new — which is exactly what makes her a viable backstop for the very
players the chest staleness hurt. Had the three deep scrolls been added to
Bartok's existing stock instead, the saves that most needed them would have been
precisely the saves that could not see them, and the fix would have shipped
looking correct while helping nobody.

**A new stock id sidesteps the staleness; an addition to an existing one does
not.** That is the cheapest available workaround for both bugs above, short of a
save-version bump.

Either fix would work — bump the save version, or use new ids — but nothing does
it today.

### `availableRecipes` still under-delivers on its name

`crafting.ts:34-40` now filters on **`learned` and inputs**, and its docblock was
updated honestly to say the `talent` gate is still ignored:

```ts
export const availableRecipes = (station: StationKind): RecipeDef[] =>
  recipesForStation(station).filter(
    (r) => (!r.learned || knowsRecipe(r.id)) && r.inputs.every((i) => countOf(i.id) >= i.count)
  )
```

It is less of a trap than it was — `armorer-job.md` §10 flagged it as
inputs-only, and cooking's `learned` gate was correctly added. But the name still
promises "recipes you can do" while omitting one of three gates, so it will return
`craftArmorHeavy` to a player with no `armorCraft` at all. Callers today:
`tests/game/crafting.test.ts` only. `CraftPanel` correctly uses
`recipesForStation` + `canCraft` and does not touch it. Gate it on `canCraft` or
rename it.

### `HOTBAR_SLOTS` is manual, and silently misses new food

Not a bug now — the lists were retuned when the dishes shipped (§3, *The quick
keys*) — but the mechanism that let them drift is unchanged.
`HOTBAR_SLOTS` (`hotbar.ts:18-23`) is a
hard-coded array of item ids with nothing tying it to `items.ts`. Add a food and it
does **not** appear on any quick key; nothing warns you, and no test covers the
lists' contents. It went stale once already: every dish this system added was
invisible to F1–F4 until someone noticed, and F4 — labelled "hearty heal" —
preferred `stew` (40 HP) over `meatHangover` (60 HP) the entire time.

Step 6 of the §10 checklist exists because of this. Treat the list as part of
shipping a food, not as a follow-up.

### Cook Hedda still has no dialogue of her own

She is `dialogue: 'town-merchant'` (`dreamisWorld.ts:1293`) — the shared trader
script (`townDialogues.ts:26-36`) that Isolde, Rurik and Bartok also use. That is
a step up from the `town-citizen` she shipped with, and it is what makes her shop
reachable at all (§8), but it is still generic: a greeting, a trade topic and an
exit, none of it about cooking.

A named cook, working the stove the player cooks at, in a game that just gained a
cookbook, has nothing to say about food. She sells the three rarest recipes in the
game with no line acknowledging what they are. The obvious hook — a `DIA_COOK.ts`
that hints at the dishes, or gates the deep scrolls behind actually asking her —
does not exist. See `armorer-job.md` §8 for the pattern, and note the trade topic
must survive the move: a bespoke DIA needs its own `trade: true` info or she stops
being a merchant (§8).

### Two merchant comments drifted when Hedda shipped

Both are mildly stale rather than wrong, and both are in `merchants.ts`:

- `:42-45` (the `edgar` scroll) says *"The other three cooking scrolls are dungeon
  finds — see `rollDungeonLoot`"*. They still are, primarily — but they are now
  also Hedda's stock, ten lines further down the same file.
- `:65-68` (Bartok) says the percentual recipes are *"deliberately NOT here —
  they're deep-dungeon finds"*. True of Bartok, but it reads as "nowhere but the
  dungeon", which stopped being the case.

Neither misleads about its own merchant; both under-describe where a scroll can
now come from. The `edgar` comment additionally omits Armourer Dorn from its list
of the four NPCs trading off that stock (§6). Cosmetic, and worth a pass the next
time someone is in the file.

### The `uz.ts` `stew` typo

`src/i18n/locales/uz.ts:455` has `'stew': 'Toʻyimli shoʻorva'` — **`shoʻorva`**,
with a doubled vowel. The correct Uzbek is `shoʻrva`, which is what every string
added by the cooking work uses (`:459` `'mushroomStew': 'Qoʻziqorin shoʻrvasi'`,
`'arcaneBroth': 'Sirli shoʻrva'`, `:481-482` likewise). Pre-existing, and now
visibly inconsistent with its neighbours in the same object.

---

## 10. Adding a new dish — the checklist

Copy-pasteable, in dependency order. Six files, no other wiring.

1. **`src/game/data/items.ts`** — add the **dish** to `defs`:

   ```ts
   {
     id: 'honeyCake',
     nameKey: 'honeyCake',
     category: 'food',
     value: 30,                                   // > the sum of the inputs' values
     icon: 'honey-cake',                          // public/images/dream/item-honey-cake.png
     stackable: true,
     use: { kind: 'nourish', hp: 18, mana: 4 }    // flat and/or *Pct, either pool
   }
   ```

   Balance it onto the ladder in §3 (apple 3 → bread 10 → meat 12 → grilled 26 →
   stew 40; potions flat 50). Percentual? Read §9 first — `hpPct` is worth 40% of
   a **fixed 40** today, while `manaPct` scales to 120.

2. **`src/game/data/items.ts`** — add the **scroll**, category `docs`, icon
   `recipe`, priced ≈2× a serving:

   ```ts
   {
     id: 'recipeHoneyCake',
     nameKey: 'recipeHoneyCake',
     category: 'docs',
     value: 60,
     icon: 'recipe',
     stackable: true,
     use: { kind: 'learnRecipe', recipeId: 'bakeHoneyCake' }   // = the RecipeDef id
   }
   ```

3. **`src/game/data/recipes.ts`** — add the recipe with `learned: true`:

   ```ts
   {
     id: 'bakeHoneyCake',        // must equal the scroll's `use.recipeId`
     nameKey: 'bakeHoneyCake',
     station: 'cauldron',        // cooking is always 'cauldron' — see §7
     inputs: [{ id: 'rice', count: 2 }, { id: 'berry', count: 3 }],
     output: { id: 'honeyCake', count: 1 },
     learned: true               // omit ⇒ free at every stove from minute one
   }
   ```

4. **Give the scroll a source** (§6) — pick ONE primary:
   - *buyable*: add `{ id: 'recipeHoneyCake', count: 1 }` to a merchant's `stock`
     in `src/game/data/merchants.ts`. Everyday dish → `trader` (Bartok);
     herbalist/fine-goods → `edgar`; cooking-specific → `cook` (Hedda).
   - *lootable*: add `'dchest-N-x': 'recipeHoneyCake'` to `RECIPE_CHESTS`
     (`src/views/DungeonScene.vue:585-595`). The id must be a real chest —
     floors 1–3 and 7–9 declare theirs literally in `dungeonWorld.ts`; floors 4–6
     generate `${chestPrefix}-h0/-h1`, `-r0/-r1` and `-boss`. Match the floor's
     theme, and remember floor 4 has no boss.

   **If you chose *lootable*, also add a merchant fallback** — put it in Hedda's
   `cook` stock at full price. Chest loot materializes once, so a chest-only scroll
   is unobtainable on every save that already opened that chest (§9). Prefer a
   redundant source over missable content; §6 explains why this overrides the
   older "never both" rule. A *buyable* scroll needs no fallback.

5. **i18n — every locale, all 21 files** (`src/i18n/locales/*.ts`). English first,
   then propagate:
   - `dream.items.honeyCake` — the dish
   - `dream.items.recipeHoneyCake` — the scroll
   - `dream.craft.bakeHoneyCake` — the recipe's panel label **and** the text of
     the "Learned: X" toast (`InventoryPanel.vue:145`)

   The scroll's `MerchantDef.nameKey` needs nothing — it is never read (§6).

6. **`src/game/systems/hotbar.ts`** — add the dish to a `HOTBAR_SLOTS` list if it
   is a staple, ordered by how expendable it is (§3, *The quick keys*). **Leave it
   out if it is rare or expensive** — a quick key that burns your best item is a
   trap. Nothing does this automatically and no test catches the omission (§9), so
   it is part of shipping the food, not a follow-up.

7. **Art** — `public/images/dream/item-honey-cake.png` (plus any
   `detailAssetSuffix` variants). Scrolls need none; they all reuse `recipe`.

**Not required:** no `StationKind`, no `CraftPanel` change, no cookbook change, no
`persistence.ts` change. The panel picks the recipe up from `RECIPES`, and the
cookbook stores ids without knowing what they mean.

**If the dish is percentual**, read §3 first. `hpPct` and `manaPct` scale on very
different curves — `hpMax` grows automatically with level, `manaMax` only if the
player spends LP — so the same percentage means different things to a fighter and
a caster. Both are worth less than a potion early and more late; price and gate
accordingly.

### Adding an ingredient

1. `items.ts` — the item. Give it a `use: { kind: 'nourish', … }` if it is edible
   raw; leave `use` off for input-only staples like `rice`.
2. Foraged? Add a `ForageKind` to `forage.ts:14` and an entry to `DEF`
   (`:16-24`) naming its texture, item id and sprite size. Then add the same
   string to the `forage` array's inline union in `dreamisWorld.ts:86` — **it is
   duplicated by hand, not imported**, exactly like `StationKind` (§7).
3. Place it: push `{ kind, x, z }` onto `forage` in `dreamisWorld.ts` (see the
   pinned berry bushes at `:1503-1508`) or `dungeonWorld.ts` (`:944`). Fixed spots
   for anything a recipe depends on — `:1496-1502` explains why the berries are
   pinned rather than left to the outskirts' random roll: a cook must be able to
   rely on a berry run.
4. Bought? Add it to a merchant's `stock`.
5. i18n `dream.items.<nameKey>` in all 21 locales, and the sprite.

---

## 11. File map

| file | role |
|---|---|
| `src/game/systems/cookbook.ts` | **the cookbook** — `knownRecipes`, `knowsRecipe`, `learnRecipe`, `reloadCookbook` |
| `src/game/defs/ItemDef.ts` | `UseEffect` — the `nourish` and `learnRecipe` kinds |
| `src/game/systems/useItem.ts` | `restore()` (flat + pct, effective-max, clamp), the `nourish` sum, consume-on-success-only |
| `src/game/systems/crafting.ts` | `canCraft` — the `notLearned` gate and its ordering; `availableRecipes` (§9) |
| `src/game/systems/persistence.ts` | `reloadAllGameSystems` — the `reloadCookbook` registration (§4) |
| `src/game/data/items.ts` | ingredients, the six dishes, the six scrolls, the food migration to `nourish` |
| `src/game/data/recipes.ts` | `RecipeDef.learned`, the six `cauldron` recipes, the free `grillMeat`/`cookStew` |
| `src/game/data/merchants.ts` | Bartok's + the `edgar` stock's scrolls, and the `cook` stock — Hedda's deep-scroll safety net (§6) |
| `src/game/systems/progression.ts` | `HP_PER_LEVEL` + the `grantXp` HP grant — **the only source of `hpMax` growth**, and what makes `hpPct` scale (§3, §9) |
| `src/game/systems/forage.ts` | `ForageKind` incl. `berry`; all mushroom kinds → one `mushroom` |
| `src/game/systems/trade.ts` | `ensureStock` / `restockMerchant` — why old saves miss new stock, and why a new stock id escapes it (§9) |
| `src/game/systems/hotbar.ts` | `HOTBAR_SLOTS` — the quick-use lists; why the percentual dishes are excluded (§3) |
| `src/keys.ts` | `G2_COOKBOOK_KEY` = `g2_cookbook` |
| `src/dream/dreamisWorld.ts` | `stoves` / `addStove` / `addOven`, the berry spots, Cook Hedda (spot + `merchant: 'cook'`), `FP_COOK`, `cookRoutine` |
| `src/dream/dungeonWorld.ts` | the chest ids `RECIPE_CHESTS` pins; dungeon mushroom forage |
| `src/views/DungeonScene.vue` | `RECIPE_CHESTS`, `rollDungeonLoot` |
| `src/views/WorldScene.vue` | stove + station interactables → `craftStation` → `CraftPanel`; `startTrade` from the NPC spot |
| `src/game/data/townDialogues.ts` | the `trader` factory's `trade: true` topic — why Hedda is `town-merchant` (§8) |
| `src/components/game/CraftPanel.vue` | hides unlearned, greys talent-locked (§5) |
| `src/components/game/InventoryPanel.vue` | the `alreadyKnown` and `learnedRecipe` feedback |
| `src/game/ai/states.ts` | `ZS_Cook` |
| `tests/game/cookbook.test.ts` | learning, the scroll, the gate + its ordering, persistence, the F9 registration, the `nourish` maths |
| `tests/game/crafting.test.ts` | `canCraft` / `craft` / `availableRecipes` |
| `tests/game/progression.test.ts` | the per-level HP grant: single, stacking, clamp, and no-level-up (§3) |

See `armorer-job.md` for the sibling craft chain — §6 there for the LP-bought
talent gate this system deliberately does not use, §9 for the stations, and §10
for the persisted-container caveat this system inherits. See `dialog-system.md`
§3.1 for how Cook Hedda's lines would get translated if she is ever given any.
