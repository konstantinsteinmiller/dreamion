# Spell Creation (Oblivion-style) — experimental

Compose your own spells from effect runes at the **Crystal Ball** in the Mage
Tower, TES-Oblivion style. **Experimental feature** — flag-gated, no quests.

```
VITE_OBLIVION_SPELL_CREATION=true     # .env — set false (or remove) to disable
```

When the flag is off: the crystal-ball prop still stands (decor), but the
station interactable, Rykar's teaching topic, the panel, custom-spell casting,
dynamic items and dynamic recipes all no-op.

---

## 1. The player flow

1. **Learn the craft.** Find **Rykar**, the spell-shaper, on the Mage Tower's
   top deck (he keeps experimenter's hours — works 6–14 and 20–02). Ask
   *"Can you teach me to shape spells?" (Learn)* → the `spellcraft` talent
   costs **5 LP**. Buying it triggers his one-time hand-off dialog explaining
   the whole system in-world.
2. **Open the shaping.** Press **[E] Create spell** at the crystal ball beside
   him (a second, editor-placed crystal ball works identically — the prop id
   `crystalBall` maps to station kind `spellCrystal`).
3. **Compose.** In the modal:
   - Socket up to **3 effect runes** (duplicates stack — two Fire runes = two
     fire bolts per cast). Hover any chip/socket for a tooltip with the live
     magnitude at your current power tier.
   - Set **Range** (projectile speed/reach) and **Duration** (over-time
     scaling: burn bonus on damage, longer mana trickle / light orb) sliders.
   - The **preview** shows tier badge, mana cost, per-effect breakdown and a
     pulsing orb in the blended spell colour.
4. **Test.** *Test spell* closes the modal and readies the draft for **20
   seconds of free casting** (no mana, nothing consumed) — aim at the two
   practice dummies east of the crystal. Then your previous spell selection is
   restored.
5. **Save.** Name it (required), then:
   - **Save as Scroll** → one single-use scroll item (`scroll_custom_…`).
   - **Save as Rune** → a permanent rune item (`rune_custom_…`) **and** a new
     recipe `Scroll: <your name>` appears at the **writing desk**
     (`scrollDesk`) so you can inscribe copies of the scroll from a blank +
     2 reagents of the spell's dominant element.

Casting a custom spell requires owning its rune/scroll **and** the
`spellcraft` talent; the magic-circle gate does not apply (circle 0). Scrolls
are consumed on cast and pay the full composed mana cost (no scroll discount).

## 2. Power tiers — your mana pool is the forge

Tier is read from **effective max mana at composition time** (equipment
bonuses count). Compose with a bigger pool → permanently stronger spell.

| manaMax | tier | multiplier |
|---|---|---|
| ≤ 30 | Weak | ×0.6 |
| 31–60 | Normal | ×1.0 |
| 61–100 | Strong | ×1.4 |
| 101–150 | Exceptional | ×1.9 |
| ≥ 151 | Godlike | ×2.5 |

## 3. The six effect runes

| rune | kind | base | on cast |
|---|---|---|---|
| effectFire | damage (fire) | 22 | one fire bolt per socketed rune |
| effectIce | damage (ice) | 20 | one frost bolt |
| effectLightning | damage (magic) | 24 | one lightning bolt |
| effectHeal | heal | 30 | instant self-heal (clamped to hpMax) |
| effectMana | mana | 15 | mana restore (instant, ×0.8 of composed amount) |
| effectLight | light | 60 s | glowing orb follows the caster |

Formulas (m = tier multiplier, r/d = sliders 0..1):
damage `round(base·m·(d>0.5 ? 1+d·0.5 : 1))` (the burn bonus is folded in at
compose time — there is no DoT system yet) · heal `round(base·m)` · mana
`round(base·m·(1+d))` · light `round(60·m·(0.5+d))` s · mana cost
`ceil(Σ(dmg 7 / heal 8 / mana 6 / light 4)·m·(0.8+0.4r+0.4d))` · projectile
speed `14+16r`.

## 4. Architecture (for future work)

| piece | file |
|---|---|
| Core: runes, tiers, compose, persistence (`g2_custom_spells`), save-as | `src/game/systems/spellcraft.ts` |
| Modal UI (sockets, sliders, tooltips, preview, test/save) | `src/components/game/SpellCraftPanel.vue` |
| Casting (multi-effect release, free-cast test window) | `src/game/usePlayerCombat.ts` |
| Dynamic spell defs (`spellDef()` fall-through) | `src/game/data/spells.ts` (`registerDynamicSpell`) |
| Dynamic items (`itemDef()` fall-through) | `src/game/data/items.ts` (`registerDynamicItem`) |
| Dynamic scrollDesk recipes | `src/game/data/recipes.ts` (`registerDynamicRecipe`) |
| Player-typed names in every locale (vue-i18n `missing` handler) | `src/i18n/index.ts` + `src/main.ts` |
| Station kind `spellCrystal` (prop `crystalBall` → panel) | `levelEditor.ts` `STATION_PROP_KINDS` + scene `craft:open` branch |
| Rykar (dialog / trainer / spot / routine) + hard station + dummies | `DIA_RYKAR.ts`, `trainers.ts`, `dreamisWorld.ts` |
| The talent gate | `SkillId 'spellcraft'` in `src/game/stats.ts` |
| Ultra-fidelity crystal ball (textures `crystal-orb`, `arcane-velvet`) | `src/dream/g2props/arcane.ts`, `scripts/textures/crystal-ball.mjs` |
| Tests (tier bounds, compose, persistence round-trip) | `tests/game/spellcraft.test.ts` |

Custom spells re-register their items/recipes/spell-defs on boot and after
quick-load (`reloadCustomSpells()` from `persistence.ts`), so saves survive
reloads. Events: `craft:open {kind:'spellCrystal'}`, `spellcraft:test`,
`spellcraft:lightorb`.

Known limits (v1, by design): no DoT ticks (folded into impact damage), mana
restore is instant rather than a 10 s trickle, per-spell icons reuse the blank
rune/scroll art, the practice dummies are aim markers (not damageable), and
the 20 s test window exists as one constant in combat and a mirrored one in
the scenes' narration toasts.
