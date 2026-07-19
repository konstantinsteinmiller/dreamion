# Dreamion — Game Design Document

## Short description (max 150 chars)

Wander a moonlit dream in first person — a 3D world built entirely from
handcrafted 2D pixel art. Collect dream shards before you wake.

## Long description (max 500 chars)

Dreamion drops you into a lucid dream: a walled night-garden of pine forests,
tents, market stands and still water, rendered as a real 3D space where every
tree, fence and wall is a chunky 2D pixel-art sprite or texture. Explore in
first person — walk, run, jump — find the dream shards hidden around the
dreamscape and talk to the sleeping stranger. A cozy retro "3D in 2D"
exploration game, and the seed of a much larger dream-RPG to come.

## Controls

- **Desktop:** Click to capture the mouse (pointer lock). Mouse = look,
  `WASD` / arrow keys = walk, `Shift` = run, `Space` = jump, `Esc` = release
  mouse.
- **Mobile / touch:** left half of screen = virtual joystick (walk; push far =
  run), right half = drag to look, on-screen button = jump.

## Goal of the game

Explore the dream garden and collect all **dream shards** (glowing crystals).
Collecting every shard "deepens the dream" (prototype completion screen →
restart exploration). The long-term goal of the project is a Gothic 2-like
open-world RPG (NPCs, factions, melee combat, day/night, inventory) — all of
that is explicitly **out of scope for this prototype**; the prototype proves
the art style, the world-building pipeline and the first-person feel.

## Art style — "3D in 2D" (the core pillar)

Derived from the 8 reference screenshots in `src/assets/reference/`
(screenshots of *Game.exe* on CrazyGames):

- The world is true 3D geometry (walls, floors, tents, crates, canopies) but
  **every surface is low-res pixel-art texture** with nearest-neighbor
  filtering — no smoothing anywhere.
- **Vegetation, characters and props are flat 2D billboard sprites** standing
  in the 3D world (pines, oaks, agaves, ferns, bushes, grass tufts, the NPC,
  the shards). Y-axis billboarding: sprites turn to face the camera but never
  tilt.
- Fences are flat alpha-cutout quads placed as 3D segments (wooden plank
  fence, blue-violet metal fence).
- **Night mood:** deep blue-black starry sky, dark mountain/treeline
  silhouette ring around the world, saturated mid-dark greens for foliage,
  grey stone, maroon planks. Distance fades into dark blue fog.
- The whole frame renders at a **reduced internal resolution** and is upscaled
  with `image-rendering: pixelated`, so even geometry edges get the chunky
  pixel look of the references.
- Flat/unlit materials (colors baked into the pixel art) — lighting mood comes
  from the palette + fog, matching the reference look and keeping the GPU load
  tiny.
- HUD: minimal pixel-style text lines top-left (control hints, objective),
  small crosshair in the center, shard counter.

All assets are **generated in-repo** (procedural pixel-art generator script,
`scripts/generate-dream-assets.mjs` → `public/images/dream/`) so they can be
regenerated/tweaked at any time and individually overridden later by dropping
replacement files onto the same paths (see `art-todo.md`).

## World (prototype scene: "The Dream Garden")

One walled courtyard (~48×36 m), inspired by the reference layout:

- Stone-brick perimeter wall (dark grey blocks) enclosing the garden.
- A maroon plank-wall house corner with a "CLOSED" door alley.
- Grey stone paving plaza + paths; grass yards; dirt trails.
- A canvas tent on a dirt patch, framed by low wooden plank fences.
- A market/storage stand: wooden posts + beige canvas canopy over stacked
  crates.
- A sunken water basin behind blue-violet metal fencing.
- Pines and one broad-leaf tree inside; agaves, ferns, bushes, grass tufts
  scattered on the grass; forest of pine billboards + mountain silhouette
  outside the walls, under a gradient starfield sky.
- 1 NPC (sleeping stranger sprite) near the tent with a speech bubble.
- 6 dream shards placed around the garden (behind the tent, in the crate
  stand, by the pool, in the plaza, in the tree corner, near the alley).

## Player character

First-person camera at 1.7 m eye height. Walk 4 m/s, run 7 m/s, jump with
gravity, subtle head-bob while moving. Cylinder-vs-AABB collision against
walls/props; cannot leave the courtyard (prototype boundary = the wall,
matching the reference game).

## Progression / meta (prototype)

- `dreamion_state` blob (already wired to SaveManager) persists: shards
  collected this dream, total dreams completed, sound settings, language.
- Completion overlay when all shards are found → "dream again" resets shards.

## Books, Lore & Message Scrolls

The world tells its own history. Scattered through Dreamis are readable **books**
(bound tomes) and **message scrolls** (single sheets) that carry lore, town
history and quest hints — the founding of Dreamis, the Nine Descents beneath the
town, a militia notice against drawing blades in the walls. Each opens a
full-screen **aged-parchment reader**: a book as a two-page spread you turn leaf
by leaf, a scroll as a single unfurled sheet, both drawn from the pocket with a
short animation before the parchment appears. All text is localised.

A player meets a book two ways. Some are **inventory items** (`docs` category) —
carried and re-read at will, never consumed. Others are **physical bookstands**:
a lectern standing in the world, Gothic 2–style, that you walk up to and read
with `[E]` (a test bookstand, "The Dreaming Land", stands in the Adventurers'
Guild hall). Both routes open the same reader.

Reading rewards curiosity: the **first** time you read any given book or scroll —
from a bookstand or from the inventory — you earn a fixed **50 XP**, once, saved
across sessions. Every later read of the same text pays nothing, so lore is an
exploration incentive, not a farm. Together these turn optional reading into
worldbuilding, quest signposting and a small, honest progression nudge.

Authoring details (adding a book, wiring an item or a bookstand, the i18n rules,
the first-read ledger) are documented in **`book.md`** (companion to
`dialog-system.md` for the dialogue system).

## Out of scope for the prototype (Gothic 2 roadmap parked)

Combat, inventory, dialogue trees, quests, factions, day/night cycle, save
slots, chapters. The world/asset pipeline is built so these can be layered on.

## General
In GENERAL for all work: Do your work on a high-fidelity basis, don't do just good enough! that's important. Make the interactions feel good,
add vfx juice where applicable (take care of optimizing to not overload the CPU/GPU).
Don't take shortcuts to save on tokens or implementation time.

The game starts right into the first scene and has no usual main-menu.

The game needs to be fully responsive (all mobile orientations, min portrait sizes: 320x658px, tablet and desktop sizes) and optimized for mobile portrait and landscape play,
but also tablets and desktop (up to fullscreen). Don't use fixed pixel values if possible, use percentage or vw and vh to define size relations.
Take safe-area into account. Take into account that images are
not selectable like in normal web environments, but allow drag and click events to perform game logic.
Follow web-game standards: fast jump into the game by optimizing hot-path loading and delaying uncritical assets until after
the game has started to show.

Save all state variables in one object named `dreamion_state`.

---
