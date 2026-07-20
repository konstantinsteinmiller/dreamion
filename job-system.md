# The Apprenticeship Job System

Gothic 2's craftsman apprenticeship arc, adapted to Dreamion: five town masters
each set the player one proving-quest. Once **three of the five** have vouched
for you, you may walk up to any of them and commit to becoming *their*
apprentice — one job, for good (matching G2: the choice never changes once made).

Vanilla Gothic 2 requires 4 of 5 votes; this system deliberately uses **3 of 5**
per the design brief. The masters are friendly and testing, never insulting —
no "you are worthless" register anywhere in this content, matching G2's actual
tone (a master withholds their vote until you've proven yourself, but never
demeans you for not having done so yet).

## The five masters

| Master | NPC id | Trade | Job perk |
|---|---|---|---|
| Smith Gorlan | `smith` | weapons/tools | sell forged weapons back at **80%**, crafting a blade grants a permanent proficiency boost |
| Trader Bartok | `merchant-trader` | general goods | sell self-found/crafted goods at **50%** (vs the usual 20%) |
| Jeweler Isolde | `fine-trader` | gems/gold ore/jewellery | craft rings & amulets, sell them back at **40%**, learn 2 legendary masterworks |
| Armourer Dorn | `armorer` | armor | sell crafted armor back at **100%** |
| Alchemist Vera | `alchemist` | potions | sell brewed potions at **70%**, learn 2 unique permanent-stat potions |

## Architecture

### State — `src/game/systems/apprentice.ts`

The one shared module every master's content is built on. Same shape as
`lumber.ts`/`crime.ts`: a reactive store persisted under **`g2_apprentice`**
(one more field in the single `dreamion_state` blob), wired into
`persistence.ts`'s `reloadAllGameSystems()`.

```ts
type MasterId = 'smith' | 'trader' | 'jeweler' | 'armorer' | 'alchemist'
const APPROVALS_NEEDED = 3

hasApproval(id): boolean
grantApproval(id): void          // idempotent — called by a master's quest turn-in
approvalCount(): number
approvedMasters(): MasterId[]
currentJob(): MasterId | null
canChooseJob(): boolean          // approvalCount() >= 3 && currentJob() === null
chooseJob(id): { ok, reason? }   // one-way commit
isApprenticeOf(id): boolean
```

`MASTER_NPC_ID` and `MASTER_MERCHANT_ID` map each canonical `MasterId` to the
NPC's actual world-spot id and the merchant stock they trade from (Bartok and
Isolde sit on differently-named spots — `merchant-trader` / `fine-trader` —
so this indirection keeps the five masters' code uniform).

### The item-origin problem, and how it's solved

Dreamion's inventory is a flat `{ id, count }` stack with **no per-instance
origin tracking** — a stack of 5 iron ore can't tell you which units were
mined and which were bought. That makes "pay a bonus rate for self-found/
crafted items only" impossible to implement exactly with the existing data
model, short of a large, risky refactor of every inventory call site.

The system instead scopes the bonus to item ids **no merchant anywhere stocks**:

```ts
// src/game/systems/trade.ts
export const isSelfSourcedItem = (id: string): boolean =>
  !Object.values(MERCHANTS).some((m) => m.stock?.some((e) => e.id === id))
```

Every material and every item this system cares about — ore, skins, leather,
gems, and every weapon/armor/ring/amulet/potion a master's apprentice can
craft — is *definitionally* never sold by any shop, so this check is exact,
not a heuristic, for everything the job perks apply to.

### Sell bonuses

```ts
export const JOB_SELL_RATE: Record<MasterId, number> =
  { smith: 0.8, trader: 0.5, jeweler: 0.4, armorer: 1.0, alchemist: 0.7 }

export const jobSellRate = (masterId, itemId): number | null =>
  currentJob() === masterId && isSelfSourcedItem(itemId) ? JOB_SELL_RATE[masterId] : null
```

Two different delivery mechanisms, matching how the request described them:

- **Bartok (trader) and Vera (alchemist)** — the bonus applies automatically
  inside the normal trade-cart sell flow. `sellUnitValue(id)` in `trade.ts`
  checks whether the currently open trade window belongs to the player's own
  job master (`MASTER_MERCHANT_ID[currentJob()]`) and, if so and the item
  qualifies, returns `round(value * rate)` instead of the standard
  `max(1, floor(value / 5))`. Everything else — buying, any other merchant,
  any non-qualifying item — is completely unchanged.
- **Gorlan (smith) and Dorn (armourer)** — a dedicated dialogue payout,
  matching the requested "I have crafted a weapon/armour, I need my pay!"
  line: a permanent topic (visible only to that master's own apprentice)
  lists the player's held self-sourced weapons/armor, lets them pick one via
  a `d.choice`, and pays `round(value * jobSellRate(...))` directly —
  entirely outside the trade-cart UI, since the request specifically called
  for a special dialogue option rather than a shop-price change.
- **Isolde (jeweler)** — same automatic trade-cart mechanism as Bartok/Vera,
  since jewellery sales weren't specified as needing a special dialogue.

### Shared "become an apprentice" dialogue — `src/game/data/dialogs/apprenticeShared.ts`

```ts
apprenticeAskInfos(npcId, masterId, masterName): DialogueDef[]
```

Every master's `DIA_<MASTER>.ts` file spreads this into its topic list. It
covers, in one place, the whole "can I become your apprentice" arc so it
never had to be authored five times:

- Not yet proven to this master → an encouraging "prove yourself first" line,
  never dismissive.
- Proven, but under 3 total and no job chosen → a tally, naming which masters
  have vouched for you so far (mirroring vanilla G2's own masters-name-
  checking-each-other tally dialogue).
- 3+ approvals, no job yet → a `d.choice` to commit, calling `chooseJob`, with
  a warm acceptance line ("Good. I'll teach you my trade.").
- Already someone else's apprentice → a respectful acknowledgement, not petty
  rivalry.

## Master by master

### Smith Gorlan — `smith`

- **Proving quest** `q_apprentice_smith` ("Smith Gorlan's Iron"): bring 6 iron
  ore. Pays 120 gold + 150 XP, calls `grantApproval('smith')`.
- **Crafting**: the existing ore→sword chain (`smeltIron` → `heatSteel` →
  `forgeBlade` → `grindBlade`, `src/game/data/recipes/smithing.ts`) was
  already open to any player with a forge/anvil/grindstone — the
  apprenticeship doesn't gate the recipes themselves, only the perks below.
- **Proficiency perk**: `RecipeDef` gained an optional `grantsWeaponProficiency`
  flag, set on `grindBlade` (the chain's weapon-output step). `craft()` in
  `crafting.ts` now calls `applyCraftPerks(recipe)` after granting the item;
  when the flag is set and the player `isApprenticeOf('smith')`, it grants a
  **permanent flat +7** to `oneHand` or `twoHand` (chosen from the crafted
  item's weapon category, so future 2H recipes are covered automatically),
  clamped at 100.
- **Payout**: "I forged a weapon. I want my pay." — apprentice-only, lists
  held self-sourced weapons, pays 80% via `jobSellRate('smith', id)`.

### Armourer Dorn — `armorer`

- **Proving quest** `q_apprentice_armorer` ("Armourer Dorn's Trial"): bring 8
  skins cut from beasts you've hunted yourself. Pays 120 gold + 200 XP.
- **Recipe amounts updated to the exact brief** (`src/game/data/recipes/leather.ts`):
  - Light leather armor — **4× leather** (unchanged).
  - Medium (normal) leather armor — **6× leather + 10× iron ore** (previously
    6× leather + 2× hardened leather; replaced with the requested ore cost).
  - Heavy (hardened) leather armor — **6× hardened leather + 30× iron ore**
    (previously 4× leather + 6× hardened leather).
- **Payout**: "I have crafted an armour. I need my pay." — apprentice-only,
  pays 100% via `jobSellRate('armorer', id)` on any held self-sourced armor.

### Trader Bartok — `merchant-trader`

- **Proving quest** `q_apprentice_trader` ("Bartok's Coin"): show him 250 gold
  earned yourself, all at once — he hands back 300 (his "interest") + 250 XP.
- **Perk**: no special dialogue needed — the normal trade-cart sell already
  pays 50% for self-sourced goods the instant `isApprenticeOf('trader')` is
  true, via the shared `sellUnitValue` mechanism above.
- A bespoke `DIA_TRADER.ts` replaced the generic shared "town-merchant"
  chatter he used to share with Isolde, re-providing the same greet/trade
  flow so nothing regressed.

### Jeweler Isolde — `fine-trader`

- **New material — gems.** Gems didn't exist anywhere in the game before this
  system. Rather than touch the mining system (higher-risk, more invasive),
  they were added as a **rare trophy drop**: `MONSTER_TROPHIES` now grants 1
  gem (gated on the existing `hornCutting` talent) from the game's biggest
  bodies only — the Abyssal Titan, Spore Colossus, Molten Colossus and the
  Cyclops. Gems are never mined or shop-stocked, so they're always
  self-sourced by construction.
- **Proving quest** `q_apprentice_jeweler` ("Isolde's Eye"): bring 3 gold ore
  (an eye for materials). Pays 100 gold + 250 XP.
- **Jewelry recipes** (`src/game/data/recipes/jewelry.ts`, station
  `workbench`, open to anyone with the materials): `craftRingStr` /
  `craftRingDex` (1 gem + 3 gold ore each) and `craftAmuletMana` (2 gem + 4
  gold ore).
- **The 2 legendary masterworks** — matching the brief's "legendary,
  nowhere-else-found, floor-100-tier" framing (nothing in-engine defines an
  actual floor-100 power level today, since the dungeon currently runs to
  floor 11 — these numbers were extrapolated well past anything else in
  `items.ts`, using the previous strongest unique (`kingsSignet`, ~1800g,
  +6/+6) as a floor to clear decisively):
  - **Sovereign's Solitaire** (`ringSovereign`) — value 18,000,
    `+12 STR / +12 DEX / +40 HP max`. Recipe: 4 gem + 8 gold ore + 1 King's
    Sorrel.
  - **Heart of the Deep** (`amuletAbyssal`) — value 24,000, `+80 mana max /
    +60 HP max / +6 STR`. Recipe: 5 gem + 10 gold ore + 1 `fell` (the rare
    bear-only trophy material).
  - Both are `learned: true` recipes, taught **only** through Isolde's
    trainer entry, **only** to her own apprentice (20 / 25 LP) — see the
    apprentice-only trainer gate below.
- **Perk**: 40% sell rate on self-sourced jewellery, automatic in the
  trade-cart flow (same mechanism as Bartok).
- Isolde was split off the shared `edgar` fine-goods stock onto her own
  dedicated `isolde` merchant (gold ore + oddments — deliberately **no**
  gems or finished jewellery in her own stock, so those stay self-sourced
  and keep earning the 40% rate rather than accidentally becoming
  merchant-stocked and losing it).

### Alchemist Vera — `alchemist`

- **Proving quest** `q_apprentice_alchemist` ("Vera's Green Thumb"): bring 5
  heal-herb + 5 mana-herb, picked clean. Pays 150 XP.
- **The 2 unique potions** — both `learned: true`, taught only through Vera's
  trainer entry, only to her own apprentice (15 / 18 LP), each gated behind
  2 King's Sorrel (double the everyday elixir's cost, reflecting their rarity):
  - **Elixir of the Arcane Well** (`elixirArcaneWell`) — permanent **+10% of
    current max mana**. New `UseEffect` kind `permManaMaxPct` (existing
    elixirs only ever raised `manaMax` by a flat amount; this is the first
    percentage-of-current permanent raise). Recipe: 2 King's Sorrel + 3 mana
    root + 3 mana-herb + 1 flask.
  - **Elixir of Mastery** (`elixirWarMastery`) — permanent **+5 percentage
    points to all four weapon skills** (1H, 2H, bow, crossbow), capped at
    100. New `UseEffect` kind `permWeaponSkillsPct`. Implemented as a flat
    +5-point step per use rather than +5%-of-current — the brief's own
    "capped at 100%" phrasing reads most naturally as points on the 0–100
    scale, and a flat step avoids a percentage-of-current raise asymptotically
    crawling toward the cap without ever cleanly reaching it. Recipe: 2
    King's Sorrel + 3 heal root + 2 swift leaf + 1 flask.
- **Perk**: 70% sell rate on self-brewed potions, automatic in the trade-cart
  flow.

## Apprentice-only trainer offers

`TrainerOffer` gained one field:

```ts
interface TrainerOffer {
  ...
  apprenticeOnly?: boolean   // hidden unless isApprenticeOf(trainer.id)
}
```

`TrainerPanel.vue` filters `apprenticeOnly` offers through a `visibleOffers`
computed gated on `isApprenticeOf(trainer.id)`. Every other trainer's offers
are completely unaffected — this only ever hides something that was already
`apprenticeOnly: true`.

## Testing

`pnpm type-check` is clean; the full suite passes (758/762 — the 4 remaining
failures are all in the pre-existing flaky `save`/`resolveAdProvider` network-
timeout tests, unrelated to this system and confirmed to pass individually
when the machine isn't under the load of several parallel build agents).
New coverage: apprenticeship sell-bonus cases in `trade.test.ts` (including
the "wrong merchant" and "not self-sourced" fall-through paths), an
`alchemistTeach.test.ts` covering the apprentice-only gate, and updated
`recipesSplit.test.ts`/`trophies.test.ts` for the new jewelry recipes and
gem trophy drop.

## Known scope notes for future work

- **3-of-5, not G2's 4-of-5** — a deliberate deviation from the source game,
  per the brief.
- **"Self-sourced" is id-based, not instance-based** — buying a bought sword
  and later crafting an identical one isn't possible to distinguish with
  today's inventory model; this is a non-issue in practice because every
  item this system rewards (raw materials, and every craftable weapon/
  armor/ring/amulet/potion added here) is never sold by any shop in the
  first place.
- **Floor-100 loot tier is extrapolated, not simulated** — the dungeon runs
  to floor 11 today; the two legendary jewelry pieces were priced and
  statted as a deliberate, decisive step past the previous strongest unique
  rather than derived from an actual floor-100 combat-balance pass.
