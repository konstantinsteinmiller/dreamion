---
name: ultra-high-fidelity-assets
description: ALWAYS use when generating, editing or reviewing Dreamion pixel-art TEXTURES, ITEM ICONS, SPRITES or 3D PROPS/MODELS — anything under scripts/textures/*.mjs, scripts/monsters/*.mjs, scripts/lib/spritegen.mjs, or src/dream/g2props/*. Enforces ultra-high-fidelity output: the three-LOD ladder, `authored4x: true` on every NEW texture, the S-parameterization contract (structural sizes scale with S, fine detail stays texel-sized, extras gated behind `if (S >= 2)` / `if (S >= 4)`), `wrap` correctness for seamless tiles vs cutouts, deterministic mulberry32 seeds, the `Img.get()` fractional-coordinate trap, the ban on touching minFilter/magFilter/anisotropy/generateMipmaps (loadPixelTexture owns them — the anti-motion-sickness rule), the "new textures never go in the generate-dream-assets.mjs monolith" rule, and MANDATORY visual verification via a rendered contact sheet. Trigger phrases: "add a texture", "new item icon", "generate assets", "gen:textures", "gen:monsters", "authored4x", "the icon looks wrong", "add a prop/model", "ultra high fidelity", "high fidelity textures", "detail level", "LOD", "asset looks blurry".
---

# Ultra-high-fidelity texture, sprite & model generation

The user's standing requirement is **ultra high fidelity for texture generation
and models**. In this repo that phrase is not a vibe — it is a specific set of
mechanical opt-ins. Miss one and the asset silently ships at a lower fidelity
than you think you authored, because the pipeline degrades quietly rather than
erroring.

## 1. The three-LOD ladder, and why `authored4x` is the whole game

Every generated asset ships at three resolutions, selected at runtime by the
player's Asset Detail setting (`src/dream/textures.ts:38-46`):

| File | Detail level | How it is produced |
| --- | --- | --- |
| `name.png` | `low` | `draw(1)` — the chunky reference style |
| `name.2x.png` | `medium` | `draw(2)` — REDRAWN with real extra detail |
| `name.4x.png` | `high` | `draw(4)` **only if `authored4x`**, else `scale2x(draw(2))` |

`saveLod` (`scripts/lib/spritegen.mjs:250-265`) is where this is decided:

```js
if (opts.authored4x) {
  s4 = draw(4)            // the draw fn re-runs at S=4 → `if (S >= 4)` fires
  if (wrap) finishTile(s4)
} else {
  s4 = scale2x(s2, wrap)  // EPX upscale — resolves NOTHING new
}
```

**Without `authored4x: true`, your `.4x` is just an EPX upscale of the 2x art.**
It smooths staircase corners and nothing else. Every `if (S >= 4)` branch you
carefully wrote never executes, and the detail you believe you authored does not
exist in any shipped file. This is the single most common way "ultra high
fidelity" work has been silently thrown away here.

**Every NEW texture opts in.** The legacy assets deliberately do NOT: flipping
`authored4x` on globally would silently restyle ~149 shipped textures
(`scripts/gen-textures.mjs:9-11`, and the opt-in rationale at
`scripts/lib/spritegen.mjs:245-248`). Opt in per-texture, and only after you have
actually looked at the S=4 output (§7).

```js
// scripts/textures/mining-icons.mjs — the pattern to copy
export const textures = [
  { name: 'item-pickaxe', wrap: false, draw: drawPickaxe, authored4x: true }
]
```

### Monsters are the exception — do not pass `authored4x` there

`gen-monsters.mjs` calls `saveSprite`, not `saveLod`, and `saveSprite`
(`scripts/lib/spritegen.mjs:181-186`) hardcodes `s4 = scale2x(s2)`:

```js
export const saveSprite = (name, draw) => {
  const s1 = draw(1), s2 = draw(2), s4 = scale2x(s2)   // no authored4x path
```

So for monster sprites, **S=2 is the highest authored level** — put your best
detail behind `if (S >= 2)`. An `authored4x` key in a `scripts/monsters/*.mjs`
export is silently ignored; don't write one and don't believe it did anything.

## 2. The S-parameterization contract

From the monolith's header docblock (`scripts/generate-dream-assets.mjs:1-18`),
which remains the canonical statement of the contract:

- **STRUCTURAL sizes scale with S** — brick courses, plank heights, silhouettes.
  A wall drawn at S=2 has the same number of bricks, each twice as many texels.
- **FINE detail stays texel-sized** — mortar lines, grain, speckle stay 1px so
  higher LODs genuinely *resolve more detail* instead of just magnifying it.
- **Real extra detail is gated** behind `if (S >= 2)` / `if (S >= 4)` — faces,
  folds, facets, catch-lights, extra shading bands.

If a draw fn just multiplies everything by S, the three LODs are the same image
at three sizes and the whole ladder is pointless. The test of a correct draw fn:
at S=4 it should contain marks that are *absent* at S=1, not merely bigger.

```js
// scripts/monsters/lurker.mjs:99-104 — detail that only exists at higher S
if (S >= 2) {
  img.set(...P(9.4, 7.4), [255, 250, 220, 255]) // catch-light
  img.rect(11 * S, 6.5 * S, 1.5 * S, 1 * S, HIDE_L) // brow ridge
  img.set(...P(1.5, 12.5), SHEEN)                   // wet snout tip
}
```

## 3. NEVER touch minFilter / magFilter / anisotropy / generateMipmaps

`loadPixelTexture` (`src/dream/textures.ts:63-84`) sets these centrally and owns
them:

```ts
tex.magFilter = THREE.NearestFilter
tex.generateMipmaps = true
tex.minFilter = THREE.NearestMipmapLinearFilter
tex.anisotropy = maxAnisotropy
```

This is the **anti-motion-sickness rule**. Plain no-mip `NearestFilter` on
minification samples the full-res texture far past Nyquist, so 1px seams
re-alias every frame and the pattern "crawls" as the camera rotates. That moiré
crawl gave the user real motion sickness. The rule holds *because it lives in
exactly one place* — a single texture that sets its own `minFilter` reintroduces
the crawl for that surface and nobody will connect the nausea to your commit.

Always go through the central helpers: `tiledMaterial(...)`
(`src/dream/textures.ts:87`), `cutoutMaterial(...)` (`:93`), or the `tex()` /
`texD()` / `cut()` wrappers in the prop kit. Never hand-build a
`THREE.TextureLoader().load()` for a game asset, and never mutate a filter field
on a texture you got back from the cache — the cache is shared, so you would be
changing it for every other user of that texture too.

`cutoutMaterial` uses `alphaTest: 0.4` (not 0.5) on purpose: mip box-filtering
dilutes edge alpha and 0.5 erodes distant sprites (`src/dream/textures.ts:90-92`).
Leave it alone.

## 4. New textures go in a plugin file — never the monolith

`scripts/generate-dream-assets.mjs` is a 4660-line LEGACY monolith. It still owns
the ~149 legacy textures. **It is off-limits to edits.** Read it for reference
(especially the header contract and `drawWolf`/`drawBeast` as style exemplars),
but do not add to it and do not "tidy" it.

Every NEW texture gets its own plugin file so parallel authoring never causes a
merge conflict (`scripts/gen-textures.mjs:8-12`). The runner auto-discovers
`scripts/textures/*.mjs` (skipping `_`-prefixed files) and expects:

```js
export const textures = [{ name, wrap, draw, authored4x }]
```

Run it with an optional substring filter:

```bash
node scripts/gen-textures.mjs          # all textures
node scripts/gen-textures.mjs ore      # only files matching "ore"
pnpm gen:textures                      # package.json script
```

Good recent plugins to copy from: `scripts/textures/mining-icons.mjs`,
`leather-icons.mjs`, `cooking-icons.mjs`, `plant-sprites.mjs`,
`plant-icons.mjs`, `mining-fp.mjs`.

## 5. `wrap`: seamless tile vs cutout

- **`wrap: true`** — a seamless tile. Gets the `finishTile` unifier (applied to
  S=1 and S=2 *before* the 4x is derived, so all three LODs inherit identical
  finishing) and a **wrapping** Scale2x.
- **`wrap: false`** — a cutout (icons, sprites). No unifier; alpha is preserved
  exactly.

A **clamping Scale2x cannot make a seamless tile** — the edge pixels are
extended rather than wrapped, so a seam appears at the tile boundary at the 4x
LOD only, which is exactly the kind of bug that survives review because nobody
tests on `high`. If the asset tiles, `wrap` must be `true`.

When drawing near the edge of a seamless tile, `setWrap` is **the only way** —
plain `set` clips at the border (`scripts/lib/spritegen.mjs:97-100`).

## 6. Determinism

Every asset gets a **unique `mulberry32` seed**, and re-runs must be
byte-identical. Sharing a seed between two assets makes their noise correlate
visibly; using an unseeded `Math.random()` makes every run produce a new PNG and
turns `git status` into noise.

Note the convention of deriving per-frame seeds from one base so frames differ
but stay stable (`scripts/monsters/lurker.mjs:27`):

```js
const rnd = mulberry32(walk ? 3312 : back ? 3313 : 3311)
```

## 7. VERIFY BY LOOKING — this is the most important section

Past sessions shipped assets that were only caught by *rendering a contact sheet
and looking at it*. Real defects that passed code review:

- art running off the edge of the canvas;
- a stray floating line disconnected from the shape;
- authored detail that was invisible at true size;
- an `item-recipe` whose sub-texel line pitch collapsed into a solid ink block;
- a "pickaxe" that read as a **sword**, because its head was drawn collinear
  with the haft.

None of these are detectable by reading the draw code — the code looked correct
in every case. **Generate, then look.** The tools already exist:

```bash
node scripts/gen-textures.mjs mining              # regenerate just your file
node scripts/contact-sheet.mjs <out.png>          # ×4 sheet of ALL assets
node scripts/icon-sheet.mjs <out.png>             # ×6 sheet of item-*.png only
node scripts/icon-sheet.mjs <out.png> 2x          # …at the .2x LOD
node scripts/icon-sheet.mjs <out.png> 4x          # …at the .4x LOD (×2)
```

Write the sheet to the scratchpad, **not** the repo (`contact-sheet.mjs:1-2`
already treats its output as scratch). Then actually Read the PNG and check:

1. **Border contact** — nothing touches or runs off the canvas edge (cutouts
   need ~1px of headroom).
2. **Binary alpha** — edges are hard. Semi-transparent fringes get eaten by
   `alphaTest: 0.4`.
3. **Mutual distinguishability at true size** — view the ×1 sheet. Two icons in
   the same family must be tellable apart *without* reading the filename. This
   is what the pickaxe-vs-sword failure was: recognizable in isolation,
   ambiguous next to its neighbours.
4. **The `.4x` genuinely resolves more** — compare `icon-sheet.mjs out 4x`
   against the ×1. If it is only smoother, your `authored4x` or your
   `if (S >= 4)` branches are not doing anything.

`scripts/detail-compare.mjs` exists for LOD-vs-LOD comparison.

## 8. The `Img.get()` trap

`set` rounds its arguments; **`get` does not**
(`scripts/lib/spritegen.mjs:91-105`):

```js
set(x, y, c) {
  x = Math.round(x); y = Math.round(y)      // ← rounds
  ...
}
get(x, y) {
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]
  const i = (y * this.w + x) * 4            // ← NO rounding
  return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]
}
```

A fractional `i` indexes a Buffer with a non-integer key, which yields
`undefined`. So `get(10.5, 7.2)` returns `[undefined, undefined, undefined,
undefined]`, and an alpha guard like `if (img.get(x, y)[3] > 0)` evaluates
`undefined > 0` → `false`. **It fails closed and silently** — your conditional
draw simply never happens, with no error. Since S-scaled coordinates are
fractional constantly (`9.4 * S`, `12.5 * S`), this is easy to hit.

Use a rounding wrapper whenever you read back:

```js
const at = (x, y) => img.get(Math.round(x), Math.round(y))
if (at(x * S, y * S)[3] > 0) { /* … */ }
```

(`speckle` is safe only because its loop variables are already integers —
`scripts/lib/spritegen.mjs:145-148`.)

## 9. The pipeline is ADDITIVE — prove you broke nothing

Your change must add PNGs, not perturb existing ones. Before you claim done:

1. **Pre-existing PNGs are byte-identical.** After a run, `git status` /
   `git diff --stat public/images/dream/` must show only your new files. Any
   modified legacy PNG means you touched shared state (a seed, `finishTile`, a
   helper) — revert and rethink.
2. **All four generators still exit 0:**

```bash
node scripts/generate-dream-assets.mjs
node scripts/gen-textures.mjs
node scripts/gen-monsters.mjs
node scripts/gen-flags.mjs
```

## 10. Models — the "and models" half

The prop kit contract is `src/dream/g2props/kit.ts:5-14`: each prop is a builder
returning a `THREE.Group` whose **local origin sits on the ground (y = 0 is the
floor, +y is up), and whose "front" faces +z**. Get the origin wrong and the
prop floats or sinks wherever it is placed; get the facing wrong and it turns its
back on the room.

The fidelity rule, quoted from that docblock:

> Reinterpret G2 designs — never ship the original assets. Build recognizable,
> high-fidelity shapes from boxes/cylinders/planes with real textures (**no bare
> flat-colour blocks for the main body of a prop**).

`flat(c)` (`src/dream/g2props/kit.ts:87`) returns an untextured
`MeshBasicMaterial`. It is for **small glow/metal-glint accents only** — never a
prop's main body. A flat-shaded box body is the exact "bare flat-colour block"
the kit forbids: it reads as untextured placeholder geometry next to the
textured world around it. Main bodies get `tiledMaterial`/`cutoutMaterial` (or
the kit's `tex()`/`texD()`/`cut()` wrappers) over primitives arranged into a
silhouette you can actually recognize.

## Checklist

- [ ] New texture → new/existing plugin in `scripts/textures/`, **never** the monolith.
- [ ] `authored4x: true` on every new `saveLod` texture (N/A for monsters — `saveSprite` has no such path).
- [ ] Structural sizes × S; fine detail texel-sized; extras behind `if (S >= 2)` / `if (S >= 4)`.
- [ ] `wrap: true` iff it tiles; `setWrap` for edge-adjacent marks.
- [ ] Unique `mulberry32` seed; re-run is byte-identical.
- [ ] No filter/anisotropy/mipmap fields touched anywhere; assets loaded via the central helpers.
- [ ] Any `Img.get()` read wrapped in `Math.round`.
- [ ] **Contact sheet rendered and LOOKED AT** — border contact, binary alpha, distinguishable at true size, 4x resolves real detail.
- [ ] Legacy PNGs byte-identical; all four generators exit 0.
- [ ] Props: origin on ground, front +z, textured body, `flat()` only for accents.
