# Fight system

How combat works in Dreamion — the player's weapon flows, the four damage
types, monster tactics, and the movement/accuracy rules that make ranged and
melee feel different. Code lives in `src/game/systems/combat.ts`,
`src/game/usePlayerCombat.ts`, `src/game/combat/targets.ts`,
`src/game/ai/fightAi.ts` + `fightManager.ts`, and the scenes
(`WorldScene.vue` / `DungeonScene.vue`).

---

## 1. Damage types & resist

Four Gothic-2 types (`ItemDef.DamageType`): **blunt**, **strike**, **pierce**,
**magic**. Every attacker deals ONE type; every target has a per-type `resist`
(`combat/targets.ts#resistOf`, falling back to a flat `armor`). Rough identities:

- **blunt** (clubs/maces/hammers/mauls, fists) — best vs sturdy / undead /
  construct; weak vs lightly-armoured humanoids.
- **strike** (swords/axes/daggers) — best vs humanoids.
- **pierce** (arrows/bolts, spears/lances/polearms) — single-point; also a
  **lethal** type (see §6).
- **magic** (all spells) — one `magic` number, no per-element resist; also
  **lethal**.

## 2. The melee damage formula (`combat.ts#meleeDamage`)

NotR ruleset (the default): the **weapon-mastery %** (`oneHand`/`twoHand` skill)
IS the **critical-hit chance**.

```
base = STR + weaponDamage
raw  = base − resist
roll = 1..100
crit = roll ≤ clamp(skill + weapon.critBonus + weapon.handlingBonus)   // see §4
dmg  = crit ? base           // a crit IGNORES resist entirely
            : trunc(raw/10)   // a normal blow is a tenth of the resisted damage
floor: dmg ≥ 5
```

Fists: `STR − resist`, never crit, no `/10`. Whirl (master combo) ×1.6, heavy
**lunge** ×1.5 (`fightAi.ts#moveDamageMult`).

## 3. Weapon EQUIP flow (`systems/equipment.ts`)

- `equipItem(id)` → checks `equipKind`, ownership, then the requirement gates:
  `cond` AND (for dex weapons) `cond2`, each `effectiveStat(attr) ≥ value`.
  `effectiveStat` = base attribute + summed `equipBonus` across equipped items
  (bonuses never mutate the persisted base — save-safe).
- Slots: `melee` / `ranged` / `armor` / `ring1|ring2` / `amulet`.
- The inventory panel shows both `cond` and `cond2`, red when unmet, plus the
  weapon's **Crit chance** (`critBonus`) and **1H Handling** (`handlingBonus`).

### Dexterity weapons (rapier / sabre / scimitar / estoc / foil)

Gothic-2-style finesse blades — the DEX build's identity:

- Gate **mostly on DEXTERITY** (`cond`) with a **smaller STRENGTH** floor
  (`cond2`), so they open to an agile build that can't yet swing a war sword.
- **`critBonus: 10`** — +10 percentage-points of crit, flat, on top of mastery.
- **`handlingBonus: 6–9`** — added to the 1H mastery used for the crit roll (the
  "equip bonus to 1H handling"): since mastery = crit chance, better handling =
  more criticals + cleaner attacks. Applied in `usePlayerCombat` at swing time.

## 4. Weapon ATTACK flow

### Melee (`usePlayerCombat.ts#attack`)

`[LMB]` → control-lock 160 ms → after `SWING_HIT_MS` (200 ms) the blow lands:
`findTargetsInArc` (reach from weapon `range`, ±~40° cone, wall-blocked targets
dropped) → `meleeDamage` per target with `skill = mastery + handlingBonus` and
`critBonus`. Cooldown `SWING_COOLDOWN_MS` (430 ms); combo window 900 ms. The
avatar/viewmodel play the swing arc (`swingAnim.ts`).

`applyHit` (`combat/targets.ts`) resolves the outcome: `parried` / `hit` / `ko`
/ `dead` / `ignored`.

### Ranged — the BOW (`usePlayerCombat.ts#fireRanged`)

`[LMB]` commits the shot on the press (ammo removed then) but the arrow **looses
at the release beat** of the draw (`BOW_MS * BOW_RELEASE`; crossbows are
pre-spanned → ~60 ms). Aim is sampled AT the loose, so the arrow follows where
you look then. Reload cooldown `RANGED_COOLDOWN_MS = 1260 ms` (+40% over the old
900 — the bow's downside for its fast, forgiving aim).

Three movement/accuracy rules give the bow real texture (the design goal:
kiting shouldn't be free, and a steady stance should be rewarded):

1. **Draw slow (−80%)** — firing sets `player.shootSlowUntil = now + BOW_MS`, and
   `player.ts` multiplies move speed by **0.2** while it holds (crossbow: a short
   150 ms). You **plant to shoot**; you cannot loose at a full sprint. Restored
   automatically after the animation. Composes multiplicatively with `moveScale`.
2. **Steady aim** — accuracy is the spread cone
   `MAX_SPREAD_RAD * (1 − effSkill/100)`. Standing still → `effSkill = skill`
   (true aim). **Moving while loosing** (`player.speed > 0.5`) → `effSkill =
   skill × 0.5` (e.g. 90% bow skill → 45% while moving → a much wider cone). A
   steady breath matters.
3. **Interrupt** — taking any hit MID-DRAW (`looseTimer` pending) cancels the
   shot: no arrow, and the nocked ammo is **refunded** (you flinched). Every hit
   also plays a random `SVM_HIT_01..03` ("Arghh") in the hero's voice.

## 5. Monster tactics (`fightAi.ts` + `fightManager.ts`)

Port of Gothic's `C_FightAI` weighted move pools + the 4-priority decision
matrix. A fighter re-decides every `DECISION_INTERVAL` (0.6 s).

**Tactics** (weighted `FightMove` pools):
- `rookie` — cautious: mostly wait/parry, rare attacks.
- `fighter` — balanced, commits to the attack more than it dithers.
- `master` — aggressive: attack + whirl (×1.6) combos.
- `wolf` — darting predator: mostly lunge-bites, occasional reposition, no parry
  (a lone wolf/mole-rat stands and fights instead of circling forever).
- `flanker` — the goblin family: committed `flank` orbiting to reach the
  target's back before striking.

**Decision matrix** (`decideMove`):
- **P1 counter** — in reach + target attacking → parry / strafe.
- **P2 close** — in reach → the tactic pool (attack/parry/strafe); if an ally
  holds the attack token, strafe instead (one attacks, others circle).
- **P3 mid** — out of reach, walkable → **lunge if armed** (see §5.1) else close
  the gap.
- **P4 far** — keep closing (monsters have no ranged move; archers run
  `tickRanged`: hold range, kite if crowded, loose on a clear line).

**Attack token** (per side) — only the holder may commit a blow, so a mob
circles rather than piling on. **Standoff** — a hold distance capped at
`MAX_STANDOFF` (1.4 m) so a melee enemy stays inside a sword's swing and never
kites out of reach; `strafe`/`flank` orbit at that radius. Fighters call
`agent.resolveWalls()` after moving, so they slide along walls instead of phasing
through (no dying in a sealed pocket).

### 5.1 The heavy LUNGE — anti-kite

A leaping chase-attack that punishes hit-and-run (`FightMove 'lunge'`,
`moveDamageMult = 1.5`):

- **Armed** in the band just outside melee (`reach+0.5 … reach+4`), with the
  attack token free, when **either** the fighter is a natural lunger **or** the
  target is fleeing (`dist` rising tick-over-tick = the player kiting).
- **Executes** as a long forward leap: `executeContinuous` dashes the agent at
  `runSpeed × 2.8` across the gap during a longer windup (`LUNGE_WINDUP` 0.4 s),
  the sprite pops its forward lunge, and the blow lands at **×1.5 damage** with a
  little extra reach tolerance (it leapt in).
- **Natural lungers** (`DungeonScene.LUNGERS`: thorny bear, shadow bear, warg,
  dire wolf, hellhound) **always** lunge the moment they're in range while
  approaching — heavy predators close the distance in one bound. Everything else
  only lunges to punish a fleeing target.

## 6. KO vs kill, knockout & the player defeat

`applyHit` semantics: a **human** dropped to 0 HP is **knocked out** (`ko`) by a
non-lethal type (blunt/strike) and can be finished with a second hit; a **lethal
type** (pierce/magic) **kills outright** (`isLethalType`). Non-humans always die.
This drives the town's "only a murder-witness may kill; a subdue mob only knocks
out" rule — non-lethal mobs are coerced to strike/blunt, murder-witnesses to
pierce (`WorldScene.playerHitType`). A knocked-out player collapses first-person
and comes to at 1 HP after ~6 s; a lethal defeat robs + respawns him.

## 7. Where to tune what

| Want to change… | File / knob |
| --- | --- |
| crit formula / rulesets | `systems/combat.ts` (`meleeDamage`, `rangedDamage`) |
| bow reload / slow / steady-aim | `usePlayerCombat.ts` (`RANGED_COOLDOWN_MS`, `shootSlowUntil`, the `moving` check) |
| move speeds / shoot-slow factor | `dream/player.ts` (`WALK_SPEED`, `RUN_SPEED`, `shootSlowUntil` → 0.2) |
| tactics / decision matrix | `ai/fightAi.ts` (`TACTICS`, `decideMove`, `moveDamageMult`) |
| lunge band / speed / windup | `ai/fightManager.ts` (`LUNGE_*`) + `DungeonScene.LUNGERS` |
| weapon stats / dex crit + handling | `data/items.ts` (`damage`, `cond`/`cond2`, `critBonus`, `handlingBonus`) |
| who sells arms | `data/merchants.ts` (Bjoern — the weapons specialist) |
