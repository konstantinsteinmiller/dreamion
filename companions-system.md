# The Companion System — Party Raids, Gothic-2 Style

Five adventurers idle and chat on the Adventurers' Guild mezzanine. Earn rank E,
do each one's personal errand, and up to three of them will walk 1.5 m behind
you through every dungeon portal, fight what you fight, heal what bleeds — and
take their even cut of everything the raid earns. Knock one out or lift his
purse, and he is done with you forever.

Modelled on Gothic 2's party NPCs (Gorn/Milten/Diego/Lester escorts): followers
trail the player's *walked path* rather than beeline, assist in combat within
sight, and are released through conversation.

---

## 1. The five adventurers

All five stand on the guild mezzanine (`y 3.9`) between raids, chatting on a
9–17 s cadence (`SVM_PARTY_CHAT_*`). They are "beginner" adventurers whose
power grows with the player (§7). Definitions: `src/game/data/companions.ts`
(`COMPANIONS` — the single tuning table).

| id | name | role | the deal | unlock errand |
|---|---|---|---|---|
| `comp-sylvie` | Sylvie | attack mage | hardest hitter in the file, folds fastest (threadbare robes) | 5× mana herb |
| `comp-borgar` | Borgar | tank | huge HP + armor that scales with rank; hits like a pillow | 10× iron ore |
| `comp-fenn` | Fenn | archer | ranged dps, holds the back line | 15× arrows |
| `comp-lix` | Lix | thief | fast dex blades, thin jerkin; npcDex 60 makes robbing HER nearly impossible | 3× lockpicks |
| `comp-mirael` | Mirael | healer + summoner | never attacks; heals the hurt, calls **one** wolf at a time | 5× healing herb |

Looks are fixed villager variants + a role tint (`look`/`tint` in the table) so
the five read apart at a glance.

## 2. Unlocking & recruiting

Flow (all topics in `src/game/data/dialogs/DIA_COMPANIONS.ts`, one generated
file — five voices, one shared structure; German in `DIA_COMPANIONS.de.ts`):

1. **Meet** — each has a first-meeting greeting on the mezzanine.
2. **The errand** — "Is there something you need?" starts the personal quest
   (`q_comp_*`, journal keys `quest.comp*` in every locale). Turning it in
   calls `unlockCompanion(id)` and pays a little XP.
3. **The ask** — "Join my party for a dungeon raid." `canJoin(id)` answers:
   - `rank` — guild rank below E (`guildRankIdx < 1`): they cite guild law.
   - `quest` — errand not done: topic doesn't even show.
   - `full` — party already has `MAX_PARTY = 3` companions.
   - `betrayed` — never again (§6).
   - `ok` — `joinParty(id)`; the idler falls in behind you live.
4. **Release** — "Return to the guild — I go on alone." works anywhere
   (`leaveParty`); back in town they reappear on the mezzanine.

## 3. State & persistence

`src/game/systems/party.ts` — pure state module (mirrors `guild.ts`):

```ts
{ members: string[], unlocked: string[], betrayed: string[] }  // g2_party
```

Persisted in the `dreamion_state` blob under `G2_PARTY_KEY = 'g2_party'`; the
save filter is a blacklist, so party state rides every save/load automatically.
`reloadParty()` exists for cloud hydration. Every membership change emits
`party:changed`, which is what rebuilds the bodies live (§4).

## 4. Bodies: one owner per scene

`src/game/systems/partyScene.ts` owns every companion body. Scenes call
`bindPartyScene(ctx)` on mount, `tickParty(dt)` per frame, `unbindPartyScene()`
on unmount (WorldScene = town, DungeonScene = floors *and* rank-up challenges;
the beastiary gallery deliberately spawns no party).

A companion body is, at once:
- an `NpcAgent` + `AgentSpriteSet` slab (villager look, tint, drawn blade for
  tank/thief, bow rig for the ranged),
- a registered combat **target** (`isHuman`, HP/armor from `companionStats`) —
  attackable, plunderable, KO-able like any townsperson,
- a fight-manager **fighter** on `side: 'a'` (the ally side summons use),
- a talk interactable (`[E] Talk` → their DIA topics; also sets the
  pickpocket mark, §6).

Two modes, synced from party state on every `party:changed`:
- **idle** — mezzanine spot, chatting (WorldScene only; betrayed ones idle
  too — angry and unhirable, which is the point),
- **follower** — spawned at the player's side, trailing (below).

### The follow AI

A breadcrumb **trail** of the player's walked path is recorded every 0.35 m
(ring buffer ≈ 112 m). Follower *i* steers toward the point `1.5 m × (i+1)`
back along that path — so the file takes the route you took, around corners,
never through walls. Walk vs run picks by gap; >30 m behind (portal, teleport)
they **snap to heel**, G2-style. `separateBodies` keeps the file from
stacking. Floor height comes from `surfaceHeightAt` every tick (guild stairs,
dungeon ramps).

Portals need no special casing: every floor change remounts the scene, the
party state survives, and `bindPartyScene` spawns the followers at the
player's entry position.

## 5. Combat, healing, the one summon

Combat is the **fight manager's** job — companions are `side: 'a'` fighters
whose `enemy` is set by `partyScene.retarget()` every 0.7 s:

- anything currently attacking the player, anywhere;
- in the **dungeon** additionally: any living monster within **15 m** of any
  party body (companions provoke on sight, per the design);
- in **town**: defend-only — companions never start anything with the militia
  or the night wildlife.

Melee companions swing through the normal fighter pipeline (`landHit` →
`applyHit`). Ranged companions (Sylvie, Fenn, Mirael's casts) fire through
`partyCompanionShoot(id)` — both scenes route `onFighterShoot` there first;
non-party shooters fall through to the town's shoot-at-player path.

**Mirael** never takes an enemy. Her tick: every 8 s, heal (`18 + 6×rank`) the
most-hurt party soul below 65% — the player included — and, while anyone in
the file is fighting, keep exactly **one** summoned wolf up
(`spawnSummonAlly`, 30 s, re-called as needed). One partner summon at a time,
as designed.

XP for a kill is credited on the monster's death regardless of who landed the
blow — a companion kill is a party kill.

## 6. The split economy & betrayal

**Split** (in `party.ts`):
- `partyShareXp(xp)` — the player's cut is `⌊xp / (1 + members)⌋` (min 1).
  Applied at the dungeon kill-XP site (`DungeonScene.applyMonsterVisual`).
- `partyShareGold(gold)` — same split for **found** gold: applied in
  `mobsi.withdrawLoot`/`takeAllLoot` while `partyRaidLootActive()` (a party is
  fielded *and* the scene is the dungeon). Chests and corpse purses on a raid
  are tithed; town storage chests, trade and quest rewards never are.

This is the design's trade-off stated plainly: a big party kills what you
cannot, and slows your levels and purse while it does.

**Betrayal** (permanent, no fine, no appeal):
- KO or kill a companion **by your own hand** — `notePlayerHitCompanion(id)`
  marks the player's touch in both scenes' hit paths; the target's
  `ko`/`dead` state change then calls `betrayCompanion(id)`. A monster
  killing a companion is *not* betrayal.
- Rob one — the pickpocket WIN path (`pickpocketShared.ts`) betrays on a
  clean lift; the CAUGHT path (WorldScene `pickpocket:caught`) betrays too.
- Effects: dropped from the party, `betrayed` forever, their whole dialogue
  collapses to one cold dismissal, and a killed companion additionally goes
  through `markTownNpcDead` — gone for good.

## 7. Growing together: rank = gear

`companionStats(id, guildRankIdx, playerLevel)` in `data/companions.ts` is the
one scaling function: HP/armor/damage grow from the **player's level** (they
train together) and the **guild rank** (`gear = 1 + 0.35 × rankIdx` — a higher
rank reads as better blades/plate; for the casters, higher-circle spells =
steeper damage). Stats are read at body-spawn, so every scene entry re-equips
them to the current rank.

## 8. The E→D party trial

`RANKUP_CHALLENGES[2]` (E→D, the bandit stockade) demands a **mage companion**:
`GuildBoardPanel.doTrial` refuses to start while `partyHasMage()` is false
(Sylvie or Mirael), showing the `dream.party.needMage` note instead. Companions
follow into challenge scenes exactly like dungeon floors, so the trial is
fought as a party.

## 9. File map

| file | owns |
|---|---|
| `src/game/data/companions.ts` | the five definitions, quests, `companionStats` scaling |
| `src/game/systems/party.ts` | membership/unlock/betrayal state (`g2_party`), split math, `party:changed` |
| `src/game/systems/partyScene.ts` | bodies, follow trail, retargeting, healer/summon, chatter, `partyCompanionShoot`, `partyRaidLootActive` |
| `src/game/data/dialogs/DIA_COMPANIONS.ts` / `.de.ts` | all five dialogues + German (labels, lines, SVM texts) |
| `src/game/data/svmLines.ts` | `SVM_PARTY_CHAT_1..5`, `SVM_PARTY_HEAL/SUMMON/BETRAYED` |
| `src/views/WorldScene.vue` / `DungeonScene.vue` | bind/tick/unbind, `onFighterShoot` routing, hit-note + betrayal hooks, XP split site |
| `src/game/systems/mobsi.ts` | the raid-gold tithe on withdraw/take-all |
| `src/components/game/GuildBoardPanel.vue` | the E→D mage gate |

## 10. QA hooks

- `__town.party()` / `__dungeon.party()` — live bodies `{ id, x, z, mode }`.
- Seed a party headlessly by writing `g2_party` into the `dreamion_state`
  blob via `page.evaluateOnNewDocument` (a plain write before `reload()` gets
  clobbered by the pagehide state flush).
- Proven flows (headless e2e): spawn in both scenes, 1.5/3.0/4.5 m trail
  spacing, dungeon transfer, autonomous monster kills, the XP split toast,
  mezzanine chatter.

## 11. Adding a sixth companion

1. Add a row to `COMPANIONS` (id `comp-*`, mezzanine spot inside
   x[5,23] × z[-56.5,-49.5], free look variant, quest item).
2. Add a `CompanionLines` block (+ `DEX` entry) in `DIA_COMPANIONS.ts` and the
   German ids in `DIA_COMPANIONS.de.ts`.
3. Add `quest.comp<Name>` journal keys to every locale.
4. Done — bodies, follow, combat, split, betrayal and persistence all derive
   from the table.

## 12. Known limitations (deliberate v1 cuts)

- Companion ranged shots resolve as delayed hits (sprite anim + sound), not a
  simulated projectile — the fight manager has already checked the firing
  line.
- Companions steer by breadcrumbs + fight-manager movement and do not run the
  full collider-slide of `NpcAgent.update`; since they only walk where the
  player walked, wall clipping does not arise in practice (parity with
  summons).
- The companions' "share" of XP/gold is notional — their power derives from
  rank + player level rather than a ledger of their own; the player's reduced
  cut is the real economy (§6).
- Lix's lockpicking/pickpocketing expertise is flavour (dialogue + her own
  un-robbable dex), not a mechanical chest-opening assist.
