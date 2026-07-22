// ─── Game-progress field catalogue ──────────────────────────────────────────
//
// Field names INSIDE the single `dreamion_state` blob (see `useEpicState.ts`).
// These are not separate localStorage keys — they're properties of the one
// persisted object — but they're still a contract with the player base:
// renaming any of them strands existing players' progress on the old field.
// Treat them as load-bearing constants.

export const STAGE_KEY = 'epic_stage'
export const COINS_KEY = 'epic_coins'
export const UPGRADES_KEY = 'epic_upgrades'
export const BEST_SCORE_KEY = 'epic_best_score'
// Pre-bought "Second Chance": a sticky flag that arms the player to start every
// run with angel wings + the second-chance shield until one is consumed.
export const START_SECOND_CHANCE_KEY = 'epic_start_second_chance'
// Cosmetic ball skins: { owned: string[], selected: string }. Owned IDs are
// purchased with coins; `selected` is the equipped skin rendered on the ball.
export const SKINS_KEY = 'epic_skins'
// Best tiles travelled in ENDLESS mode (separate from the campaign best score).
export const BEST_ENDLESS_KEY = 'epic_best_endless'
// First-run onboarding assist consumed flag (true once the first run finishes).
export const ONBOARDED_KEY = 'epic_onboarded'
// Daily missions: { day: 'YYYY-MM-DD', missions: Mission[] } (regen per day).
export const MISSIONS_KEY = 'epic_missions'
// First-run-of-day 2× bonus bookkeeping: the local day it was last consumed.
export const DAILY_BONUS_DAY_KEY = 'epic_daily_bonus_day'
// One-time "you can afford an upgrade" spotlight on the Upgrades button (#16).
export const UPGRADE_SPOTLIGHT_KEY = 'epic_upgrade_spotlight_seen'
// Achievements (roadmap #13): { claimed: string[], stats: { tiles, coins,
// items, clears, bestRun } }. Lifetime counters + which milestones were banked.
export const ACHIEVEMENTS_KEY = 'epic_achievements'
// Skin IDs the player has already seen in the Skin shop — drives the "NEW!"
// badge on freshly-owned / newly-unlocked skins (roadmap #12). string[].
export const SKINS_SEEN_KEY = 'epic_skins_seen'
// ─── Dreamion (first-person dream exploration) ──────────────────────────────
// IDs of the dream shards collected in the current dream (string[]).
export const DREAM_SHARDS_KEY = 'dream_shards_found'
// How many times the player has completed a full dream (collected all shards).
export const DREAM_COMPLETIONS_KEY = 'dream_completions'
// Asset detail level: 'low' | 'medium' | 'high' (see useDetailLevel.ts —
// picks the .png / .2x.png / .4x.png variant of every generated asset).
export const DREAM_DETAIL_KEY = 'dream_detail_level'
// ─── Gothic 2 mechanics layer (gothic2-implementation-plan.md) ──────────────
// Player attributes/skills/wallet — one object (see src/game/stats.ts).
export const G2_STATS_KEY = 'g2_stats'
// In-game clock { day, hour, minute } (see src/game/clock.ts).
export const G2_CLOCK_KEY = 'g2_clock'
// Inventory entries [{ id, count }] (see src/game/systems/inventory.ts).
export const G2_INVENTORY_KEY = 'g2_inventory'
// Equipment slots { melee, ranged, armor, ring1, ring2, amulet } → item id.
export const G2_EQUIPMENT_KEY = 'g2_equipment'
// Rune/scroll spell hotbar: [itemId|null] × 7 (number keys 4..0) (systems/spellbook.ts).
export const G2_SPELL_SLOTS_KEY = 'g2_spell_slots'
// MOBSI states (chests/doors): id → { unlocked, open, loot } (systems/mobsi.ts).
export const G2_MOBSI_KEY = 'g2_mobsi'
// Ore-vein states: id → { hits, remaining } (systems/mining.ts). A worked or
// exhausted seam stays that way across reloads.
export const G2_MINING_KEY = 'g2_mining'
// Choppable-tree states: id → { hits, remaining } (systems/lumber.ts). Mining's
// twin — a tree the player felled stays a stump across reloads.
export const G2_LUMBER_KEY = 'g2_lumber'
// Foraged-plant states: id → { pickedDay } (systems/forageState.ts). A picked
// herb/mushroom stays gone until `pickedDay + FORAGE_REGROW_DAYS` has passed.
export const G2_FORAGE_KEY = 'g2_forage'
// Slain dungeon monsters: { kills: Record<`f${floor}:${monsterId}`, true>, day }
// (systems/dungeonRespawn.ts). A killed monster STAYS dead across descents to
// stop farming; at midnight (a new clockDay) ALL floors repopulate to their
// default monster count — the whole kill set is wiped.
export const G2_DUNGEON_KILLS_KEY = 'g2_dungeon_kills'
// Books the player has finished reading at least once: string[] of bookIds
// (systems/booksRead.ts). Drives the ONE-TIME first-read XP bonus — a book only
// ever pays out the first time it is opened, whether from a bookstand or the
// inventory, and stays "read" across reloads.
export const G2_BOOKS_READ_KEY = 'g2_books_read'
// Learned cooking recipes: string[] of recipe ids (systems/cookbook.ts). Taught
// by `learnRecipe` scrolls; gates every `RecipeDef.learned` recipe.
export const G2_COOKBOOK_KEY = 'g2_cookbook'
// Dialogue: { told: string[], flags: {...} } (systems/dialogue.ts).
export const G2_DIALOGUE_KEY = 'g2_dialogue'
// Merchant stocks: merchantId → InvEntry[] (systems/trade.ts).
export const G2_MERCHANTS_KEY = 'g2_merchants'
// Merchant gold pools: merchantId → number (systems/trade.ts).
export const G2_MERCHANT_GOLD_KEY = 'g2_merchant_gold'
// Alchemist Vera's bespoke restock bookkeeping: { lastDay, ranks[] } — the last
// in-game day her daily brew/gather was applied + which guild-rank milestones
// (C/B/A/SS) already granted their one-time bonus (systems/trade.ts#veraRestock).
export const G2_VERA_KEY = 'g2_vera_restock'
// Crime registry: factionId → { theft, assault, murder, hostile, lockout }.
export const G2_CRIME_KEY = 'g2_crime'
// Town "raised arms" justice: { fine, kills } — owed at the barracks.
export const G2_TOWN_ARMS_KEY = 'g2_town_arms'
// Quest log: topicId → { state, entries[] } (systems/quests.ts).
export const G2_QUESTS_KEY = 'g2_quests'
// Craftsman apprenticeship: { approvals: {masterId→true}, job } (systems/apprentice.ts).
// Which of the five masters have vouched for the player, and the ONE job the
// player has committed to (final once chosen).
export const G2_APPRENTICE_KEY = 'g2_apprentice'
// Spot ids the player has already attempted to pickpocket (systems/pickpocket.ts).
export const G2_PICKPOCKET_KEY = 'g2_pickpocket'
// Party membership, unlocked-companion quests + burned trust (systems/party.ts).
export const G2_PARTY_KEY = 'g2_party'
// Chapter number (systems/chapter.ts).
export const G2_CHAPTER_KEY = 'g2_chapter'
// Rebindable key bindings: action → KeyboardEvent code (systems/keybinds.ts).
export const DREAM_KEYBINDS_KEY = 'dream_keybinds'
// Player-placed points of interest (named map markers), keyed by world id.
export const DREAM_POIS_KEY = 'dream_pois'
// Level-editor placements: sceneKey → { propId, x, z, rot }[] (levelEditor.ts).
// Only descriptors are stored, so placements REBUILD from the current prop
// definition on load (edit a prop → every placed copy updates).
export const DREAM_EDITOR_KEY = 'dream_editor'
// Per-scene seeding bookkeeping for the level editor's DEFAULT placements
// (which seed version has been applied + which seeded ids the player deleted, so
// bumping the defaults version tops up new items without resurrecting removed ones).
export const DREAM_EDITOR_SEED_KEY = 'dream_editor_seed'
// Per-scene LevelEditor overrides for HARD-BUILT world containers (crates,
// barrels, chests baked into the scene, not editor placements): containerId →
// contents. Rides "Save to code" so filled world containers ship to everyone.
export const DREAM_EDITOR_CONTAINERS_KEY = 'dream_editor_containers'
// Per-NPC appearance variant index (assigned once on first sighting).
export const DREAM_NPC_LOOKS_KEY = 'dream_npc_looks'
// Ids of town NPCs the player has KILLED — persisted so a slain NPC stays a
// corpse across a reload instead of respawning alive (systems/townDead.ts).
export const DREAM_NPC_DEAD_KEY = 'dream_npc_dead'
// Deepest dungeon floor reached (the Scroll of Return teleports there).
export const DREAM_DUNGEON_KEY = 'dream_dungeon_deepest'
// Per-world startup bookkeeping (systems/worldStartup.ts): { visits: Record<
// worldId, number>, flags: Record<string, number> } — powers the Gothic-style
// STARTUP (first entry) vs INIT (every entry) split and scripted world flags.
export const DREAM_WORLD_STARTUP_KEY = 'dream_world_startup'
// Adventurers' Guild progress: rank (F→SS), points, kill counters, accepted
// bounties, and which rank-up challenges have been cleared.
export const GUILD_KEY = 'dream_guild'
// Mobile-only hard audio mute (boolean). On phones the OS volume rocker owns the
// device level and the Web Audio gain has no effect, so the on-screen mute is a
// silence toggle instead: suspend all audio + block new music/SFX. Persisted so
// it sticks across sessions; only ever honoured on mobile (see useMobileAudioMute).
export const MOBILE_MUTE_KEY = 'epic_mobile_mute'
