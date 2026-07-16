---
name: monster-back-sprites
description: ALWAYS use when adding, editing or reviewing a Dreamion monster/creature sprite (scripts/monsters/*.mjs, gen:monsters, MONSTER_SPRITE in DungeonScene.vue, gauntletWorld.ts, agentSprites.ts). Monsters are 2.5D extruded slabs whose REAR is visible in normal play, so every creature needs a dedicated `monster-<id>-back` frame that shows its back — no eyes, no face, no mouth, no belly. Covers the exact `-back` naming, the `draw = (walk, back) => (S) => …` signature, gating front-only features behind `if (!back)`, wiring `back:` into MONSTER_SPRITE, the two silent failure modes (omitted back → the FRONT image is reused so the face shows through from behind; a `back:` entry with no generated PNG → a 404 texture), which monsters are the reference implementations, and how to verify from behind. Trigger phrases: "new monster", "add a monster", "monster looks wrong from behind", "wrong backside", "back sprite", "monster-*-back", "face showing from behind", "gen:monsters", "bestiary", "sprite has no back".
---

# Monster back sprites

Monsters in Dreamion are **not billboards**. `AgentSpriteSet`
(`src/game/ai/agentSprites.ts:10-16`) builds each creature as a yaw-oriented
2.5D slab — a front image, a back image, and three interior "core" layers — and
orients it to the agent's *facing*, not to the camera:

> Oriented to the agent's facing (not billboarded), so as the camera circles a
> character it sees the front, then a thick shaded side, then the back — giving
> real volume.

That is why the back frame matters: **the player sees a monster's rear
constantly** — walking behind it, circling it in a fight, chasing a fleeing one.
It is not an edge case.

## The defect this skill exists to prevent

`scripts/monsters/_TEMPLATE.mjs:8` calls the back frame *"OPTIONAL; omit and the
front is mirrored"*. That sentence is technically accurate and has been read as
permission to skip it. **Do not skip it.** Here is what "the front is mirrored"
actually means, at `src/game/ai/agentSprites.ts:85`:

```ts
const back = plane(backTex ?? idleTex, -DEPTH / 2, { back: true, mirror: !backTex })
```

When `backTex` is absent the rear plane is textured with **`idleTex` — the front
image**. The mirroring only flips the UVs so the silhouette faces the right way
(`agentSprites.ts:65-73`); it does nothing about *content*. So the creature's
**eyes, mouth, fangs, and pale belly are painted onto its back** and stare at the
player from behind. There is no warning and no error — it just looks wrong, which
is precisely the "wrong backside" the user reported.

### The second, worse failure mode: a dangling `back:`

Declaring `back:` in `MONSTER_SPRITE` without generating the PNG is worse than
omitting it. `mirror: !backTex` is then `false`, so you get **neither** a real
back **nor** the mirror fallback — just a texture that 404s
(`loadPixelTexture` at `src/dream/textures.ts:72` calls `loader.load()` with no
error handler, leaving an empty texture on the material).

**This bug is live right now.** `src/views/DungeonScene.vue:340` declares:

```ts
dragonfly: { tex: 'monster-dragonfly', walk: 'monster-dragonfly-walk', back: 'monster-dragonfly-back', w: 2.6, h: 1.8 },
```

…but `scripts/monsters/dragonfly.mjs:116-117` exports only `monster-dragonfly`
and `monster-dragonfly-walk`, and no `monster-dragonfly-back.png` exists in
`public/images/dream/`. The two halves must always be changed together.

## The contract

A monster file (`scripts/monsters/<id>.mjs`) exports
`sprites: [{ name, draw }]`, discovered automatically by
`scripts/gen-monsters.mjs`. Three frames, and the names are **exact** — they are
string literals in `MONSTER_SPRITE`, matched by no fallback logic:

| Frame | Name | Notes |
| --- | --- | --- |
| idle | `monster-<id>` | required |
| walk | `monster-<id>-walk` | required — front-facing, legs shifted |
| back | `monster-<id>-back` | **required in practice** (see above) |

The back plane **never animates** — `agentSprites.ts:168-171` swaps only
`front`/`walk` on the walk cycle. So there is no `-back-walk` frame; do not add
one.

## How to write a correct back frame

Use the two-flag factory signature — `draw = (walk, back) => (S) => …` — and gate
every front-only feature behind `if (!back)`, supplying a rear equivalent in the
`else`. `scripts/monsters/lurker.mjs` is the canonical reference:

```js
const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 40 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 3312 : back ? 3313 : 3311) // distinct seed per frame

  // shared: tail, hind legs, torso, dorsal spines …

  // pale underbelly is a FRONT feature; the rear gets shadow instead
  if (!back) img.ellipse(...P(15, 25), 6 * S, 6.5 * S, BELLY)
  else img.ellipse(...P(17, 24), 6 * S, 6 * S, HIDE_D)   // shadowed lower back

  if (!back) {
    // head: skull, snout, toothy maw, big amber eye with slit pupil …
  } else {
    // back view: broad nape, no face, spines already run down the middle
    img.ellipse(...P(11, 9), 6 * S, 5 * S, HIDE)
    img.ellipse(...P(11, 7.5), 5 * S, 2.6 * S, HIDE_L)
    img.speckle(rnd, HIDE_D, 0.12, 6 * S, 5 * S, 17 * S, 13 * S)
  }

  if (!back) { /* near-side arm + webbed clawed hand reaching forward */ }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-lurker', draw: draw(false, false) },
  { name: 'monster-lurker-walk', draw: draw(true, false) },
  { name: 'monster-lurker-back', draw: draw(false, true) }
]
```

**A back frame MUST NOT show:** eyes, catch-lights, pupils, brow ridges, mouths,
maws, fangs, tongues, snouts/beaks, nostrils, ears drawn face-on, a pale
underbelly, or forward-reaching arms/hands.

**A back frame MUST show:** the same silhouette and canvas layout as the front
(same `W`/`H`, same body/limb positions — the reference files keep the head end
at low x for all three frames and only change *what is drawn there*), plus a
rear-appropriate substitute: a broad nape or rounded skull-back, a shadowed
lower back or rump, spine/dorsal ridge, shoulder blades, tail root, hindquarters,
and the far-side limbs. Keep the shared `img.outline(...)` call.

Everything else in `_TEMPLATE.mjs:14-23` still applies: creature faces left
(head at low x), feet on the bottom edge, transparent background, ~1px headroom.

## Wiring

Both halves, always, in the same change:

1. **Export the frame** in `scripts/monsters/<id>.mjs`.
2. **Declare it** in `MONSTER_SPRITE` (`src/views/DungeonScene.vue:330-344`):

```ts
swamprat: { tex: 'monster-swamprat', walk: 'monster-swamprat-walk', back: 'monster-swamprat-back', w: 1.5, h: 1.0 },
```

3. If the creature is also in the gauntlet showcase, mirror it in
   `src/dream/gauntletWorld.ts:116-118` — that table has its own `back` field.

Then regenerate:

```bash
node scripts/gen-monsters.mjs swamprat   # substring filter
pnpm gen:monsters                        # all
```

Note `saveSprite` (`scripts/lib/spritegen.mjs:181`) always derives the `.4x` LOD
via `scale2x(s2)` — there is no `authored4x` for monsters, so **S=2 is the
highest authored level**. Put your best detail behind `if (S >= 2)`.

## Current status (verified)

**Correct — use as references:** `lurker`, `molerat`, `icewolf`, `icebear`,
`thornybear`, `shadowbear`, `swamprat`, `harpy`, `swampgolem` — each uses the
`(walk, back)` signature, gates the face behind `if (!back)`, exports
`monster-<id>-back`, and declares `back:` in `MONSTER_SPRITE`.

**Broken — no back frame at all** (`draw = (walk) => …`, only 2 sprites
exported, so the front image is reused on the rear and the face shows through):

| Monster | File | `MONSTER_SPRITE` |
| --- | --- | --- |
| `dragonfly` (Giant Dragonfly) | `scripts/monsters/dragonfly.mjs:54,116` | **declares `back:` → 404** |
| `goblin` (Goblin) | `scripts/monsters/goblin.mjs:25,130` | no `back:` → mirrored face |
| `gnome` (Cave Gnome) | `scripts/monsters/gnome.mjs:26,118` | no `back:` → mirrored face |
| `orc` (Orc Warrior) | `scripts/monsters/orc.mjs:38,187` | no `back:` → mirrored face |

These are humanoids and a winged insect — the four whose faces read most
obviously from behind.

**Species-fallback creatures:** `crawler` (Cave Crawler), `guardian` (Cave
Guardian) and other kinds absent from `MONSTER_SPRITE` fall back to the shared
species sprite at `src/views/DungeonScene.vue:542-546` — `beast`/`wolf`, which
pass no `back`, so they rely on the mirror fallback in `agentSprites.ts:85`.
Giving them dedicated art means adding a `scripts/monsters/` file **and** a
`MONSTER_SPRITE` entry, not editing the monolith.

## Verify — from behind, in the browser

The bug is invisible in code review and invisible in a front-view screenshot. It
is only visible when you look at the creature's rear, so that is the required
check.

1. **Assets exist.** After `gen:monsters`, confirm all three LODs landed:

```bash
ls public/images/dream/ | grep monster-<id>
# expect: monster-<id>{,.2x,.4x}.png · -walk{,.2x,.4x} · -back{,.2x,.4x}
```

2. **Every declared `back:` has a PNG.** Cross-check each `back:` string in
   `MONSTER_SPRITE` / `gauntletWorld.ts` against
   `public/images/dream/` — a dangling entry is a silent 404.

3. **Look at the sheet.** `node scripts/contact-sheet.mjs <scratch>/sheet.png`,
   then Read it: the `-back` frame must be face-free and must share the front's
   silhouette.

4. **Spawn it and walk behind it** (chrome-devtools MCP). The gauntlet
   (`src/dream/gauntletWorld.ts:116-118`) exists for exactly this and exposes
   `window.__gauntlet.agent('<id>')` (see `scripts/p8-smoke.mjs:70`). Orbit the
   camera a full 180° past the side view to the rear and screenshot. You are
   looking for: no eyes/mouth from behind, no belly, silhouette continuous with
   the front, no white/blank plane (that means a 404 back texture).
   `scripts/pose-shot.mjs` also renders posed shots.

## Checklist

- [ ] `draw = (walk, back) => (S) => …`; distinct `mulberry32` seed per frame.
- [ ] Every face/belly/front-limb feature behind `if (!back)`, with a rear substitute in `else`.
- [ ] Third export `{ name: 'monster-<id>-back', draw: draw(false, true) }` — exact name.
- [ ] `back: 'monster-<id>-back'` added to `MONSTER_SPRITE` (and `gauntletWorld.ts` if shown there).
- [ ] `gen:monsters` run; all nine PNGs (3 frames × 3 LODs) present.
- [ ] No `back:` anywhere without a matching generated PNG.
- [ ] Viewed **from behind** in-engine: no face, no belly, no blank plane.
