# Scroll-Writing

The scribe's craft: bind a spell onto a sheet of blank vellum at a **writing
table** so an ordinary hand can loose it once. This is the `scrollDesk` crafting
station and its recipe domain. It sits beside the other crafts (smithing,
alchemy, cooking, leather, woodwork) in the same data-driven recipe framework.

## What a scroll is

- A **one-use** consumable. Casting from a scroll spends the item (see
  `usePlayerCombat` / `spellbook.ts`) — unlike a rune, which casts forever off
  mana.
- A scroll still costs a **fraction** of the spell's normal mana, so it is not
  free: `scrollManaCost = min(15, max(5, round(spell.manaCost / 2)))`
  (`src/game/data/spells.ts`). Every scroll therefore lands in a **5–15 mana**
  band, ordered by spell power:
  - Fire Bolt 5 → **5**, Fireball 15 → **8**, Fire Shower 30 → **15** (ceiling).

**Balance rationale.** A written scroll must be worth more than the blank +
reagents that made it, but a scroll cast must stay cheaper than the rune cast
(that is the point of a scroll — a cheap, spend-once shot for a hand that has not
mastered the rune). Halving the rune's mana with a 5/15 clamp spans the intended
band with the current spell table; the blank sheet (`scrollBlank`, value 30) is
priced below the cheapest finished scroll (`scrollFire`, 80) so writing always
adds value.

## Learning it

Scroll-writing recipes are **learned per recipe** (`RecipeDef.learned`, the same
cookbook mechanism as cooking — `knowsRecipe` / `learnRecipe` in
`src/game/systems/cookbook.ts`). There is no blanket talent gate. Two ways to
learn a recipe:

1. **Read a recipe scroll** — a `docs` item with
   `use: { kind: 'learnRecipe', recipeId }` (e.g. `recipeScrollFireball`). Reading
   it once adds the recipe to the cookbook. Found as loot or bought from Haynold.
2. **Have Haynold teach it** — the scribe on the Mage Tower's **1st (living)
   floor** is a trainer with a `kind: 'recipe'` offer (`trainers.ts` `haynold`,
   `learnRecipeForLp` for Learning Points). Talk to him → **"Can you teach me
   something?"** → the TrainerPanel lists each scroll recipe he knows
   (`DIA_HAYNOLD.ts`, `onFinished` → `trainer:open` for `haynold`). He is also a
   merchant (blanks, fire-herbs, finished scrolls, and the recipe scrolls).

Until a recipe is learned it is **hidden** from the writing table's panel (the
shared CraftPanel filters `!r.learned || knowsRecipe(r.id)`) — an unlearned
scroll is a secret, not a greyed goal. So a fresh scribe sees "You have nothing
to make here" at the desk until they read a recipe scroll or Haynold teaches one.

## Where you write

The station kind is **`scrollDesk`**. Three ways to reach one:

1. **The guild hall table** — a working writing table is hard-built into the
   Adventurers' Guild hall against the west wall (`dreamisWorld.ts`,
   `addWritingTable('st-guild-scribe', 4.1, -53.3, π/2)`), in the clear gap
   between the hearth and the wall-trophy, its slope facing east into the room.
   It registers in `world.stations` like every other station; `[E]` opens the
   CraftPanel scoped to `scrollDesk`.
2. **Haynold's scribe corner** — the Mage Tower's living floor (F2, Haynold's
   floor) seeds a `writingTable` at the rim (`worldFurnishings.ts`,
   `tp('writingTable', 164, 2.75, MT_F2, 'mt-2-scribe')`), its chair pulled up
   OFF the radial approach so it can't steal `[E]` focus. So you can write
   scrolls right where the scribe teaches them.
3. **Editor-placed** — the `writingTable` prop is a placeable crafting station.
   Drop it in the level editor (Crafting category, "Lesepult"/"Writing Table")
   and it becomes functional: outside editor mode its `[E]` emits `craft:open`
   for `scrollDesk` (`STATION_PROP_KINDS` in `src/game/systems/levelEditor.ts`).

The scroll desk gets a distinct CraftPanel presentation — a parchment-tinted
header strip with a quill glyph (`station === 'scrollDesk'` in `CraftPanel.vue`,
presentation-only; the recipe list is the shared component).

## Recipe anatomy

Each scrollcraft recipe (`src/game/data/recipes/scrollcraft.ts`) is:

- **1 `scrollBlank`** (the base vellum) **+ 1–3 element-matched reagents**;
- `station: 'scrollDesk'`;
- `talent: { id: 'scrollwriting', min: 1 }` (the gate);
- `output`: the finished, castable scroll item.

### The starter recipe — the Fireball scroll

```
writeScrollFireball:
  1 × scrollBlank  +  2 × manaHerb (Fire Herb)  +  1 × manaRoot (Fire Root)
  →  1 × scrollFireball          (talent: scrollwriting ≥ 1)
```

The reagents are the existing arcane fire-flavoured plants (`manaHerb`,
`manaRoot`, displayed as Fire Herb / Fire Root) whose element matches the spell
bound onto the vellum — nothing new is invented for the starter.

## How to add a recipe

1. **`src/game/data/recipes/scrollcraft.ts`** — add a `RecipeDef` to
   `SCROLLCRAFT_RECIPES` (`station: 'scrollDesk'`, `talent` gate, inputs =
   1 blank + reagents, output = the scroll item).
2. **`src/game/data/items.ts`** — the output scroll item must exist (with a
   `scrollItem` link on its spell in `src/game/data/spells.ts` so it can be
   cast), and its reagents too.
3. **i18n** — add the recipe's `nameKey` under `dream.craft.*` in
   `src/i18n/locales/en.ts`, then propagate to every locale.
4. That's it — the index (`src/game/data/recipes.ts`) already aggregates
   `SCROLLCRAFT_RECIPES`, and the guild table + editor props pick it up
   automatically.

## Asset inventory

Prop + textures authored for the station (all `authored4x`, deterministic
mulberry32 seeds, loaded via the central pixel-texture helpers):

- **`writingTable`** prop — `src/dream/g2props/arcane.ts` (`buildWritingTable`).
  A carved dark-oak scriptorium desk: panelled body + side drawer, a slanted
  writing slope with an unrolled half-written manuscript (the hero), a green
  baize writing blotter in an oak frame on the working ledge (the tell-tale
  scribe's surface — green felt, NOT the bugged `leather` id), an inkwell with a
  standing quill, a lit candle (the only `flat()` bodies are its flame + glow),
  an open reference book, and a slotted rack of rolled scrolls. Origin on the
  ground, front (+z) = the slope/drawer face. German palette name in
  `deNames.ts` (`Schreibtisch`).
- **`scripts/textures/writing-table.mjs`** — texture plugin:
  - `writing-oak` — seamless quarter-sawn dark-oak tile (the desk body).
  - `writing-parchment` — cutout: an unrolled manuscript page, half written,
    with a rubricated red drop-capital (the slope's page).
  - `writing-quill` — cutout: a white goose-feather quill.
  - `item-scroll-blank` — cutout: the `scrollBlank` item's inventory icon (a
    pale rolled blank scroll tied with a red cord; referenced by items.ts as
    `icon: 'scroll-blank'` → `item-scroll-blank.png`).

Regenerate with `pnpm gen:textures` (or `node scripts/gen-textures.mjs
writing-table`). The prop is code-only and rebuilds live.
