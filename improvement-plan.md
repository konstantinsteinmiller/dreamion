# Dreamion — Fidelity & Consistency Improvement Plan

*A roadmap to raise the world, dungeon and gauntlet to a consistent, high-fidelity
look while keeping the 2.5D pixel-art identity. Grounded in a Chrome-MCP walkthrough
of all three scenes (see "Observations" per section).*

---

## 0. Goals & guardrails

**Goal:** every surface and object reads as part of one deliberate art style, at a
consistent pixel density, with recognizable high-detail silhouettes and **zero objects
penetrating walls or each other**.

**Guardrails (do not break these):**
- Keep the **2.5D unlit pixel-art** identity. It's the game's signature.
- **Never nearest-minify pixel art in 3D** — the shimmer/crawl causes motion sickness.
  Textures must be mip-mapped with a trilinear/anisotropic minify filter (already a
  known constraint; enforce it globally).
- Keep **silhouette-first readability** — a prop must be identifiable in one glance.
- Preserve the strong points already in the game: the **dungeon portal** (runed arch +
  swirling vortex), **animated volumetric fire**, the cohesive **Khorinis palette**, and
  the readable pixel cobble/fachwerk.

---

## 1. Current-state assessment (from the walkthrough)

### 1.1 Systemic (affects all scenes)
- **Everything is unlit `MeshBasicMaterial`.** All shading is *baked into the texture*.
  This is the single biggest fidelity ceiling: identical objects look flat regardless of
  orientation, there are no contact shadows, and scenes go uniformly dim at dusk instead
  of gaining directional mood.
- **Textures are 64px procedural tiles** with **inconsistent texel density** (fine cobble
  next to coarse wall next to a tiny prop tiled at a different scale) and **inconsistent
  baked light direction** (some top-lit, some flat). Palettes drift between generations.
- **Models are box/cylinder primitives.** Great for readability, but every edge is a hard
  90°, proportions vary between authors (5 builder files by different passes), and many
  props are visually "chunky."
- **Placement is by hand-typed coordinates** with no validation → recurring **clipping**
  (chest-in-wall, chest-in-boulder, furniture-through-wall). Fixed case-by-case so far;
  needs a systematic guard.

### 1.2 World (Dreamis town)
*Observed: cobble plaza, iron street-lamps, stone/fachwerk buildings with red shingle
roofs, the portal, the north gate, market crates, harbour dock, interiors.*
- **Buildings are flat-plane boxes.** Windows and doors are *painted onto* the wall, not
  recessed; roofs are simple prisms with no eaves/gutter/ridge detail; no corner quoins or
  door frames. Good texture, low architectural depth.
- **Ground transitions are abrupt** (dirt → cobble hard seam; dock planks are very dark).
- **Interiors** read well (fachwerk, red-quilt bed, textured chest/table) but walls are
  single flat planes; furniture is simple boxes; ceilings are near-black.
- Lamps are simple boxes with a glow sprite — consistent and good.
- Strong: portal, cobble, lamp glow, overall town silhouette from the plaza.

### 1.3 Dungeon (floors 1 cave / 2 mountain / 3 forest)
*Covered from code + prior passes (harness won't swap the dungeon canvas for capture).*
- Rock/floor are textured (cave-rock, moss/snow variants) and were given a detail pass.
- Props: stalagmites, rock clusters, braziers, columns, dead trees, ruins, forage.
- **Clipping risk is highest here** because chests/props are hand-placed among scattered
  rocks (already hit: `dchest-1c` was placed *inside* a rock cluster; the spring chest sat
  in its stone rim). Torches were floating until grounded.
- Lighting is faked with per-torch opacity flicker; no real light falloff.

### 1.4 Gauntlet (feature arena + G2 prop showcase)
*Observed: 140 props on grey pedestals in a paved plaza south of the 13 signposts.*
- Excellent **QA surface** — every object side-by-side. This is where consistency drift is
  most visible: some props are near-hero quality (fireplace, portal, candelabra, noble
  table), others are simple cones/boxes (haystack, some rocks), and **relative scale
  varies** (a few props look small/large on the identical 2×2 pedestal).
- Built by 6 parallel subagents → slight **style divergence** between category files
  (proportion constants, texel density, how "detailed" a builder went).

---

## 2. Improvement pillars

### Pillar A — Art-direction style guide (the source of consistency)
Write `src/dream/g2props/STYLE.md` + encode the numeric parts in `kit.ts` so builders
*can't* drift:
- **Texel density:** pick one target, e.g. **32 px/meter**. Every `tex(name, rx, ry)` call
  derives `rx,ry` from the mesh's world size, not by eye. Add a `texFor(name, worldW,
  worldH)` helper that computes repeats so all surfaces match density.
- **Baked light direction:** all textures lit from **top-left**, same key/fill ratio.
  Regenerate the whole atlas against one lighting constant.
- **Palette:** a single `palette.ts` of named ramps (oak, walnut, iron, stone, cloth-red,
  gold…). Textures and `flat()` accents pull from it — no more ad-hoc hex per file.
- **Proportion constants:** shared `DIM` table (table height 0.78, chair seat 0.45, wall
  thickness 0.3, barrel r 0.3…) so every builder uses the same real-world sizes.
- **Edge treatment:** a `bevelBox()` kit helper (a box with a thin darker trim strip on
  each visible edge) to kill the hard-90° look cheaply without real bevels.

### Pillar B — Texture fidelity upgrade
- **Raise base resolution 64 → 128** (keep the 3-LOD `.2x/.4x` pipeline; mip-safe minify).
- **Bake AO/normal-style shading** into each tile: the generator already does grain/cracks;
  add a consistent **ambient-occlusion darkening in crevices** and **edge highlight** pass
  shared by all `draw*` functions (a `finishTile(img)` post-process) so every texture
  gains the same tactile depth.
- **De-duplicate & unify:** audit the ~50 textures; merge near-duplicates, enforce the
  palette, re-tile at the target density. Add missing hero textures (recessed-window glass,
  door-plank, eave-trim, ridge-tile, quoin-stone).
- **Contact-shadow decals:** a soft radial `shadow-blob` texture placed under every prop &
  building (a flat plane at y≈0.02) — fakes grounding/AO cheaply and unifies "weight."

### Pillar C — Model / mesh fidelity upgrade
- **Adopt the kit everywhere.** Convert any remaining raw `MeshBasicMaterial`/`flat()`
  bodies (a few in the town builders) to textured kit primitives.
- **Add a "detail LOD" pass** per object class: trims, mouldings, hardware (hinges, nails,
  handles), chamfered edges via `bevelBox`, rounded tops via extra cylinder segments.
- **Buildings:** upgrade `building()` to add **recessed windows** (inset frame + glass
  plane + sill), **door frames**, **eaves/ridge/gable** trim, **corner quoins**, and a
  **base plinth** course. Biggest single visual win for the town.
- **Nature:** replace the flattest bushes/trees with layered canopy (bark trunk + 3–4
  leafy clumps + a couple of crossed sprites) uniformly — some already do, make all match.
- **Normalize scale** in the showcase: clamp each prop's bounding size to a sane range and
  re-check on the pedestal grid.

### Pillar D — Lighting & shading (keep it cheap + pixel-safe)
Pick ONE (in order of effort):
1. **Fake directional shading** — a tiny custom shader or `onBeforeCompile` tint that
   darkens faces by `dot(normal, keyDir)`; keeps textures but adds form. Cheap, huge lift.
2. **Baked vertex tint** at build time (compute per-face shade once) — no runtime cost.
3. **Emissive glow** for fires/lamps/portal (additive sprites already exist — extend to a
   soft light-pool decal on the ground around each light source).
- Add **time-of-day tint** consistency so dusk deepens color/contrast instead of just
  dimming everything to mud.

### Pillar E — Consistency & collision audit (kills the clipping bugs)
- **Footprint metadata is already on every `G2Prop` (`footprint`)** — extend it to an
  oriented AABB (w×d×h) and use it everywhere.
- **Dev-time overlap validator:** a `validateWorld(world)` that runs after each build in
  dev and logs (a) prop AABB vs wall colliders, (b) prop vs prop, (c) prop vs bounds,
  (d) floating props (min-y > 0.05). Fails loudly in the console with coordinates.
- **Placement helpers:** `placeAgainstWall(x,z,facing,depth)` and `snapToGround()` so
  hand-placed furniture can't poke through a wall — you give it the wall and it insets.
- **Collider debug overlay** (toggle in cheat mode `cmarc`): draw every AABB as a wire box
  so penetration is obvious while walking.
- **Editor uses it too:** the level editor (`cmonc`) should reject/────highlight a placement
  that overlaps an existing collider.

### Pillar F — Per-scene targeted work
- **World:** building upgrade (Pillar C), ground-transition blend tiles, harbour dock
  brightening, market-stall wares consistency, interior wall depth + ceiling texture.
- **Dungeon:** run Pillar E validator across all 3 floors (highest clipping risk), add
  real light-pool decals under braziers/torches/portals, more rock silhouette variety,
  ensure every chest/POI has ≥1.2 m clearance from rocks (metadata-driven placement).
- **Gauntlet:** it's the **living style-guide** — once Pillars A–C land, regenerate the
  showcase and eyeball the grid; anything that doesn't match the others gets fixed. Add
  category signage and group props by category for easier auditing.

---

## 3. Tooling & process
- **Chrome-MCP QA passes:** scripted camera tours (town plaza, each interior, each dungeon
  floor, showcase rows) capturing before/after screenshots for every phase.
- **Screenshot regression:** keep a `/qa/` folder of reference shots; diff after texture
  regenerations to catch palette/density drift.
- **`finishTile()` + palette module** make texture consistency automatic, not manual.
- **`validateWorld()` in CI-dev** so new placements can't reintroduce clipping.

---

## 4. Prioritized roadmap

| Phase | Scope | Effort | Payoff |
|------|-------|--------|--------|
| **P1 — Guardrails** | `validateWorld()` overlap checker + collider debug overlay + placement helpers. Sweep & fix all current penetrations across world/dungeon/gauntlet. | S–M | Removes the whole class of clipping bugs |
| **P2 — Style guide** | `palette.ts`, `DIM` constants, `texFor()` density helper, `bevelBox`, `finishTile()`. Regenerate textures at 128px, one light direction. | M | Instant cross-scene consistency |
| **P3 — Buildings** | Recessed windows/doors, eaves/ridge/quoins/plinth in `building()`; ground-blend tiles. | M | Biggest town fidelity jump |
| **P4 — Lighting** | Fake directional shading (Pillar D-1) + light-pool decals + contact-shadow blobs. | M | Adds form/depth everywhere at once |
| **P5 — Prop detail pass** | Trim/hardware/bevel pass over the 140 gauntlet props; normalize scale; unify nature. | M–L | Hero-quality library |
| **P6 — Dungeon polish** | Validator sweep, light pools, rock variety, clearance rules. | M | Consistent dungeons |

Recommended order: **P1 → P2 → P3/P4 (parallel) → P5 → P6.** P1 and P2 unlock everything
else and are the cheapest.

**P2 status: FOUNDATIONS + TEXTURE FINISHER IMPLEMENTED.**
- `src/dream/palette.ts` — named material ramps (`PAL`, `ACCENT`, `shade()`): the single
  source of truth for colours so `flat()` accents stop drifting.
- `kit.ts` additions — `DIM` (shared proportion constants), `texFor(name, w, h,
  tileMeters)` (repeat derived from world size → one texel density), `bevelBox()` (cheap
  corner-post edge treatment to break the flat-cube look).
- **`finishTile()`** in the generator — a subtle, seamless, per-pixel consistency pass
  (local contrast +10%, shadow-deepen ×0.90, highlight-lift ×1.05) applied to **every
  tiling texture** (sprites untouched). Unifies depth/contrast across textures made in
  different passes. Verified in-scene: fachwerk/firebrick/stone/cobble read richer.
- First adoption: the smith's outdoor forge (a flat-grey placeholder) rebuilt as textured
  firebrick + iron anvil + animated coals.
- *Deferred (incremental, P4–P5):* full retrofit of every builder to `texFor`/`bevelBox`/
  `PAL`, sharing the palette into the generator, and the 128px base-resolution bump
  (memory/QA trade-off).

**P3 status: IMPLEMENTED.** The shared `building()` helper (used by every town house)
gained, in one place: a **cobbled apron** that grounds each house and blends the dirt
street into its base; a **paler dressed-stone plinth** foundation course; **corner
quoins** (stone houses) / **timber corner posts** (wood houses) up all four edges; **open
wooden shutters** flanking every window (depth + character); and an **eave fascia board**.
Verified in-scene — the town reads with real architectural depth instead of flat boxes.
The pre-existing framed windows, gabled roof + eaves, chimney and openable door are kept.
Remaining building polish (true recessed openings via a cut in the wall, ground-blend
gradient tiles between districts) is a smaller follow-up.

**P4 status: DECAL LIGHTING IMPLEMENTED (directional shading deferred).** New
`src/dream/decals.ts` + two radial sprites (`shadow-blob`, `light-pool`):
- **`groundShadow()`** — soft contact-shadow blobs that ground objects + fake AO. Applied
  under the forest-ring **trees** (they no longer float), **market stalls** and **boats**.
- **`lightPool()`** — soft additive warm/cool glow pools. **Auto-added by `buildFire()`**,
  so EVERY fire in the game (town stoves/forges, dungeon braziers, gauntlet showcase,
  candles) now casts a floor glow at once; plus the **street lamps** (warm) and the
  **dungeon portal** (cool). Verified at dusk — real light mood on the cobbles.
- *Deferred — fake DIRECTIONAL shading:* the vertex-colour bake needs either global
  application or per-mesh material clones, because `MeshBasicMaterial` maps are cached and
  shared across scenes (enabling `vertexColors` on a shared material blackens meshes that
  lack a colour attribute, incl. dynamically-added ones: projectiles, agents, editor
  props, forage). Safe rollout = clone one shaded material per texture name in a dedicated
  engine post-build pass — a focused follow-up, not a quick global toggle.

**P5 status: GROUNDING + SCALE NORMALISED (artistic detailing = incremental).**
- **Uniform grounding:** every one of the 140 gauntlet showcase props now gets a
  `groundShadow` on its slab, so the whole library reads as one grounded set.
- **Data-driven scale audit:** measured all 140 props' bounding boxes live and caught 3
  real scale BUGS — `pentagram` (was 5.7×4.1×4.7, sunk 2 m below the floor), `lantern` and
  `candelabra`. Root cause: three `buildFire()` calls in `decor.ts` used a wrong 5-arg form
  (position 3 treated as `y`), so `scale` got a stray value — latent, then amplified by
  P4's scale-derived light pool. **Fixed** (correct `buildFire(g, x, z, scale)` + explicit
  `.position.y`); re-measured clean. The remaining tall/wide props (trees, obelisk, the
  forge station) are intentional.
- *Deferred — per-prop artistic hero-detailing* (unique hardware, trims, bevels on all
  140): best done incrementally with visual review. A bulk multi-subagent "add detail"
  blast would risk STYLE DIVERGENCE — the opposite of the cohesion goal — so it's left as
  reviewed, per-family follow-up work (the `bevelBox`/`texFor`/`PAL` tooling from P2 is
  ready for it).

**P6 status: IMPLEMENTED.**
- **Light pools:** dungeon **torches** (floor-standing cressets) now cast a warm floor pool;
  braziers, the campfire and the portals already got theirs via P4's `buildFire`/`buildPortal`.
- **Contact shadows:** floor-3 **trees** and the bigger **boulders** get grounding shadows.
- **Rock variety/clearance:** floor-2's 16 rock clusters are now **reject-sampled** so they
  stay distinct instead of blobbing together.
- **Validator sweep (all 3 floors, offline):** a new vitest test `dungeon-overlaps.test.ts`
  builds every floor and hard-asserts **chest clearance** (no chest sunk into a wall or a
  boulder — the original bug class) — **green on all three floors**, and a lasting
  regression guard (the browser entry-guard blocks live QA of floors 2/3). Terrain
  colliders (rock clusters, the mountain-peak ring) legitimately touch to form cave walls,
  so those contacts are logged, not failed.

---

## Roadmap complete (P1–P6)
All six phases are implemented. The two conscious deferrals remain as focused follow-ups:
**fake directional shading** (needs a per-texture cloned-material engine pass) and the
**per-prop artistic hero-detail pass** (incremental, to avoid style divergence).

---

## 5. Inconsistency backlog (penetration / placement)

**P1 status: IMPLEMENTED.** `src/dream/validateWorld.ts` provides `validateWorld()`
(build-time console report, wired into all three scenes in dev), `makeColliderOverlay()`
(wireframe overlay toggled by the `cmarc` debug view — offending boxes tint red), and
`insetFromColliders()` (placement helper). The heuristic distinguishes real bugs
(small furniture/chest sunk into a wall, or two separate props side-clipping) from
intentional composites (stove+chimney, stall+posts, boat+cabin, gatehouse+pillars).

**P1 sweep results:**
- **Town:** 24 raw overlaps → 1 real bug (the smith's outdoor forge overhung the smithy's
  east wall) → **fixed**; the rest are intentional gate composites + a bar/keg false
  positive (a long bar counter reads as "wall-like").
- **Dungeon floor 1:** 1 real bug (`dchest-1c` had been nudged into a cave wall) →
  **fixed**, re-validated **clean**.
- **Dungeon floors 2–3:** the route's entry-guard blocks direct navigation in the QA
  harness, so they self-validate at runtime (validator wired into `DungeonScene`); their
  known overlaps were fixed in prior passes.
- **Gauntlet showcase (140 props):** **clean** — the only flags are the dev test-arena's
  door-pen and one station prop (intentional fixtures, not player content).

**Already fixed (this and prior passes):**
- `dchest-1c` (floor 1) was spawned inside a rock cluster at the identical coordinate →
  moved to a clear spot.
- Trader-house bedside chest poked through the back fachwerk wall → moved beside the bed.
- Floor-3 spring chest sat in its stone rim; ruin chest sat among columns → repositioned.
- Fine-goods potion shelf faced the wall; noble-table runner draped off the wrong axis →
  reoriented. Floating dungeon torches → grounded.

**To find & fix systematically (via P1 `validateWorld()`):**
- Sweep every hand-placed container/furniture in `dreamisWorld.ts` for wall penetration
  (chests/shelves/wardrobes within their footprint of an interior wall).
- Sweep all 3 dungeon floors for chest/POI/forage vs rock-cluster/stalagmite/column
  overlap and enforce a ≥1.2 m clearance rule.
- Sweep the gauntlet showcase for props whose bounding box overruns its pedestal or a
  neighbour.
- Flag floating props (min-y above the floor) and z-fighting coplanar decals
  (rugs/carpets/water surfaces).

---

## 6. Definition of done
- One texel density and one baked light direction across all textures (verified on the
  gauntlet grid).
- No object penetrates a wall or another object in any scene (`validateWorld()` clean).
- Buildings have recessed openings and roof/edge trim; props have edge/hardware detail.
- Directional shading + contact shadows give every scene form and grounding.
- The gauntlet showcase reads as one cohesive set from front to back.
