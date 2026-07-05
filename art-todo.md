# Art TODO — Dreamion

Every asset ships as generated pixel art from `scripts/generate-dream-assets.mjs`
(deterministic, seeded — rerun with `node scripts/generate-dream-assets.mjs`).
**Drop-in override:** replace any PNG in `public/images/dream/` with a file of
the same name to override it; sizes may differ (keep roughly the same aspect
ratio) — the engine samples with nearest-neighbor, no code change needed.

**Detail levels (LOD):** every asset is emitted THREE times —
`name.png` (low, the authentic reference style), `name.2x.png` (medium,
Scale2x-refined) and `name.4x.png` (high, Scale4x). The player detail
setting (`useDetailLevel.ts`, persisted as `dream_detail_level`) picks the
variant at load time and LIVE-swaps already-loaded textures. Overrides must
provide all three files (or just the base — missing variants 404 and keep
the previous image, so ship all three). Tileable textures are upscaled
wrap-aware so seams keep tiling.

Style contract (all files): chunky pixel art, night palette (deep blues,
mid-dark saturated greens, grey stone, maroon planks), hard 1px shading,
no anti-aliasing, no gradients. Reference: `src/assets/reference/*.png`.

## Tileable textures (repeat on 3D geometry)

| File | Size | Used on | Repeat scale |
| --- | --- | --- | --- |
| `wall-stone.png` | 64×64 | perimeter walls | 2 m per repeat |
| `wall-planks.png` | 64×64 | red house walls | 2 m |
| `floor-paving.png` | 64×64 | plaza + paths + pool rim | 2 m |
| `floor-grass.png` | 64×64 | whole ground plane | 2 m |
| `floor-dirt.png` | 64×64 | camp patch, north path | 2 m |
| `floor-wood.png` | 64×64 | tent + stand floors | 2 m |
| `water.png` | 64×64 | pool plane (UV-scrolled) | 2 m |
| `tent-canvas.png` | 32×32 | tent roof/back | — |
| `canopy.png` | 32×32 | stand roof (beam grid when tiled) | 1 m |
| `crate-a.png` / `crate-b.png` | 32×32 | crate boxes (slats / panel) | 1 box face |
| `door.png` | 24×40 | house door decal | 1.3×2.2 m |
| `tent-front.png` | 52×28 | tent front gable (trim + piping; doorway is an alpha HOLE — the 3D interior shows through) | 4.8×2.6 m |

## Alpha-cutout quads

| File | Size | Used on |
| --- | --- | --- |
| `fence-wood.png` | 32×24 | camp fences (tiled runs) |
| `fence-metal.png` | 32×32 | pool fencing (tiled runs) |

## Vegetation sprites (STATIC X-cross: two intertwined perpendicular quads,
## bottom-anchored, random yaw — like the reference game)

| File | Size | World size | Notes |
| --- | --- | --- | --- |
| `pine.png` | 48×64 | 9–15 m tall | interior giants + outer forest ring (ring is tinted darker in-engine) |
| `tree-oak.png` | 56×64 | 8.5 m | SE corner tree |
| `plant-agave.png` | 30×24 | ~1.6 m | spiky rosette |
| `plant-fern.png` | 30×24 | ~1.5 m | leafy clump |
| `bush.png` | 26×18 | ~2 m | round shrub |
| `grass-tuft.png` | 12×10 | 0.55 m | scattered on lawn |

## Camera-facing billboards (characters/collectibles only)

| File | Size | World size | Notes |
| --- | --- | --- | --- |
| `npc.png` | 24×36 | 1.55 m | villager by the tent — **needs 2-frame idle** later |
| `shard.png` | 16×24 | 0.52×0.78 m | collectible crystal (spins, bobs) |

## Sky

The sky is procedural in-engine (vertex-colored gradient dome + two crisp
star `Points` layers) — no bitmap. An equirect sky texture pinched into
radial streaks at the zenith, so don't reintroduce one.

| File | Size | Used on |
| --- | --- | --- |
| `mountains.png` | 1024×160 | silhouette ring (mountains + treeline) |

## Outstanding for a polished entry (not yet generated)

- `npc-idle-2.png` — second idle frame (blink / breathe) for the villager
- `shard-glow.png` — soft additive halo behind the shard
- `campfire-1..4.png` — animated campfire for the tent camp (+ light flicker)
- `sign.png` — readable "CLOSED" sign for the house door
- `logo_256x256.webp` replacement in `public/images/logo/` (still epicrolla's)
- `bg-tile_400x400.webp` splash backdrop in `public/images/bg/` (still epicrolla's)
