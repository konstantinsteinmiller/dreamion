# Arcade Mini-Games

Three small, self-contained puzzle games played from an **Arcade Machine** — a
pure side-diversion **outside** the core loop (no XP, no progression, no
persistence, nothing to grind). They exist to give the player a light, pick-up-
and-put-down distraction.

The whole feature is behind a build flag, so it ships only where switched on.

## Feature flag

`MINIGAMES_ENABLED` → the Vite env var **`VITE_MINIGAMES_ENABLED`**.

- Enabled when `VITE_MINIGAMES_ENABLED=true` (set in `.env`, on by default for
  dev/testing). Comment it out to ship a build without the arcade.
- Read once at load in `src/game/systems/minigames.ts` → `minigamesEnabled`.
- When off: the Arcade Machine prop still exists in the level-editor palette
  (so old placements don't error), but it registers no `[E]`, opens nothing,
  and `MinigameHost` is not mounted.

## The games

| Game | id | What it is |
| --- | --- | --- |
| **Runestones** | `stones` | Zanzarah-style lockpick: a 3×3 "lights-out". Tap a runestone to flip it + its 4 orthogonal neighbours; clear the whole board. Always seeded to a solvable, quick scramble. |
| **Monster Merge** | `monster2048` | A 2048 clone on a 4×4 grid. Slide (arrows / swipe); equal monster tiles merge into the next-stronger Dreamion monster; score on merges; game-over when boxed in. Tiles reuse the existing `monster-*` sprites. |
| **Gem Match** | `match3` | A Candy-Crush match-3 on an 8×8 grid. Swap adjacent gems to line up 3+ of a colour; matches clear, gems fall, new ones drop, cascades chain. Endless. |

Each game has its own visual style, its own ultra-high-fidelity textures, and
its own synthesized sound effects (WebAudio via `getAudioContext()`).

## Where things live

- **State / registry / flag:** `src/game/systems/minigames.ts` — `minigamesEnabled`,
  `MINIGAMES`, `openPicker()`, `launchGame(id)`, `closeGame()`, `minigameActive`.
- **Host overlay:** `src/components/game/MinigameHost.vue` — the game-chooser +
  lazy-mounts the active game; each game emits `close`.
- **The games (standalone Vue overlays):** `src/components/game/minigames/`
  `StonesGame.vue`, `Monster2048.vue`, `Match3Game.vue`. Each is a fullscreen
  modal, self-contained (no engine/scene dependency), emits `(e:'close')`.
- **Arcade Machine prop:** `src/dream/g2props/arcade.ts` (`arcadeMachine`),
  registered in `g2props/index.ts` so it appears in the level-editor palette.
- **Textures (ultra-HD, via the asset pipeline):**
  `scripts/textures/arcade.mjs` (cabinet/screen/marquee),
  `scripts/textures/minigame-stones.mjs`, `.../minigame-2048.mjs` (board tile),
  `.../minigame-match3.mjs` (gems + tile). Monster Merge reuses `monster-*` sprites.
- **i18n:** `dream.minigames.*` in `src/i18n/locales/{en,de}.ts`.

## Placing an Arcade Machine

- **Level editor:** the "Arcade Machine" prop is in the palette (Decoration).
  Place it like any prop; its `[E]` is wired scene-side on load
  (`registerArcades()` in `WorldScene.vue`) → opens the game chooser.
- **Gauntlet (`/gauntlet`):** one is placed in a dedicated **walled nook west of
  the player's spawn** (through a doorway in the west wall), built in
  `gauntletWorld.ts` (`GAUNTLET_PROPS.arcade`) and wired in `GauntletScene.vue`.

## How it's gated in a scene

Opening any arcade overlay flips `minigameActive`, which each scene folds into
its "a panel is open" computed (`anyPanelOpen` in World, `isSimPaused` in the
gauntlet) — that pauses the sim and blocks world input. Opening the picker also
releases pointer-lock so the overlay is clickable.

## Adding a fourth game

1. Add a `MinigameId` + a `MINIGAMES` entry in `systems/minigames.ts`.
2. Create `src/components/game/minigames/<Name>.vue` (modal, emits `close`).
3. Lazy-import + branch it in `MinigameHost.vue`.
4. Add its `dream.minigames.<id>.*` keys to every locale.
5. Author its textures in `scripts/textures/minigame-<id>.mjs` (follow the
   ultra-high-fidelity-assets rules; contact-sheet verify).
