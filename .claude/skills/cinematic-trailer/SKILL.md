---
name: cinematic-trailer
description: Produce cinematic Dreamion trailers/teasers/devlog footage with the scripts/trailer rig — headless Puppeteer capture with virtual-time stepping (perfectly smooth 30fps regardless of render speed), free-flight spline cameras, boss-tracked shots, and an ffmpeg pipeline with G2 music, transitions and title cards. ALWAYS use when the user asks for a trailer, teaser, cinematic, camera flight, flythrough, promo video, devlog clip, "capture footage of X", or to redo/extend/retime any shot of an existing trailer.
---

# Dreamion Cinematic Trailer Pipeline

The complete rig lives in `scripts/trailer/` (built 2026-07-22 for the first full
trailer — `dreamion-trailer.mp4` in the project root). It captured a 96s, 3-act,
fully-scored 1080p trailer. Reuse it; don't reinvent.

| Script | Role |
|---|---|
| `rig.mjs` | Library: browser launch, virtual-time patch, cinematic camera, HUD hide, spline sampling, `recordShot`, `still` |
| `scout-town.mjs` / `scout-dungeon.mjs` / `scout-maze2.mjs` | Composition stills + maze-corridor finder (edit poses, rerun) |
| `record-all.mjs` | The SHOT MANIFEST (town / dawn / dungeon / cyclops groups) + runner |
| `record-cy2.mjs` | Boss-tracked takes (per-frame camera aim at the cyclops) |
| `assemble.mjs` | Encode + acts + transitions + endcard + boom SFX + music bed + mux; stages: `endcard boom town dungeonact cyact final audio mux` (or `all`) |

Outputs land in `scripts/trailer/frames/` and `clips/` (gitignored, as are
`*.mp4/*.wav/*.ttf` there and `dreamion-trailer*.mp4` in the root).

## What to expect from the user's prompt

Prompts are usually loose ("make a trailer showing X, Y, Z, amaze me"). Translate
them into: a **shot list** (place + camera move + duration), an **act structure**
(3 acts + title + endcard worked well), **music per act**, and **transitions**.
Only ask questions if the target length or platform (YouTube vs portal upload)
genuinely changes the work; otherwise pick strong defaults and show results.
For "redo shot X" requests: edit that one entry in the manifest, re-record just
that group, re-run the affected assemble stages — never recapture everything.

## The workflow (in order, never skip scouting)

1. **Preflight** — dev server on port 2050 (usually already running; else start
   one), `ffmpeg -version`, Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`.
2. **SCOUT** — capture stills of every planned composition (`still()` poses),
   **view them yourself**, iterate until each frame is strong. This step is what
   made the first trailer good: ~60 stills, several reframes (castle too close,
   portal approached from the wrong axis, mage tower dropped as boring).
3. **RECORD** — shot groups in `record-all.mjs`. ~0.3s/frame real time.
4. **QA FRAMES** — view mid-shot frames + per-act contact sheets
   (`select='not(mod(n,20))',scale=480:270,tile=8x7`). Look for: HUD/subtitle
   leaks, wall-filled frames, camera inside geometry, missing actors.
5. **ASSEMBLE** — `node assemble.mjs all` (or stage by stage after edits).
6. **FINAL QA** — full contact sheet + `showwavespic` waveform (music continuity,
   booms present, outro fade), A/V duration match.
7. **DELIVER** — master is huge (~320MB/96s; pixel art kills x264). Make
   `-web.mp4` (crf 21) and a `-preview.mp4` under **30 MiB** (720p crf 28) for
   SendUserFile.

## Core techniques (why the rig works)

- **Virtual time**: `evaluateOnNewDocument` patches `requestAnimationFrame` +
  `performance.now`; rAF callbacks queue and fire only on `__vtStep(1000/fps)`.
  The engine derives dt from the rAF timestamp (engine.ts `loop`), so every
  captured frame advances exactly 1/fps — smooth output at any real speed.
  Capture at 45fps and play at 30 for 1.5× slow motion (used for the boss vault).
- **Free camera**: `e.player.update = () => {}` disables gravity AND collision,
  then set `player.{x,y,z,yaw,pitch}` per frame. Camera eye = `y + 1.62`.
  Catmull-Rom spline over keyframes; eases: `mild` (default), `smooth`,
  `accel` (t² — used for the portal dive), `none`.
- **Orientation**: yaw 0 faces −z (north); to face a target
  `yaw = atan2(-(tx-x), -(tz-z))`; positive pitch looks UP.
- **HUD hide**: tag the LARGEST canvas `data-cine`; CSS
  `body *:not([data-cine]){visibility:hidden!important} [data-cine]{visibility:visible!important}`.
  Catches SVM bark boxes, minimap canvases, the mute icon. Re-applied per shot.
- **Engine handle**: `window.__dreamEngine`, else walk `canvas.__vueParentComponent`
  to a `setupState` with `engine`.
- **Dungeon god mode**: poll `window.__dungeon.god(true)` from an init script —
  deep-floor mobs kill the camera-player in seconds otherwise (death reroutes to /world).
- **Boss-tracked camera** (`record-cy2.mjs` TRACK): each frame find the boss in
  `__dungeon.monsters()` (entry with `hp > 800`), aim yaw/pitch at `(x, 5.4, z)`.
  Use this for ANY moving-actor shot; a guessed static aim missed the boss once.
- **Corridor finder**: scan `window.__eng.world.colliders` for clear lanes
  (point-in-inflated-AABB along candidate x/z lines). **Bound the scan to the
  maze interior** or it "finds" void outside the map (looks black on camera).

## Scene control cheat-sheet

- Town time: `__town.freeze()` (clockSpeed=0), `__town.setHour(h)` (lighting:
  darkness 0 from 7–18h, dawn ramp 5–7 → `setHour(6)` = pink dawn). NPCs WALK to
  new routine spots after setHour — don't change hour for populated shots;
  default 8:00 has everyone at work posts. Dawn/night shots: separate page, scenic only.
- Town landmarks: market (0,15); fountain plaza (0,−24) + Herald/priest (−4.5,−23.5);
  castle keep (81,−48) on the y=6 plateau (arc from (30,12,−10)→(50,18,−34) facing it);
  West Terrace deck y=6, glide x −72→−87 at z=−36; guild door (14,−38), interior
  hall to guildmistress (13.5,−56.6); dungeon portal (14,−22) — approach along z
  from the south, front-on; harbor cogs (±12,44–46), gate at (0,26).
- Guild fly-through trap: the front DOOR is closed — camera clips through it
  (flat-brown frames). `assemble.mjs` rejoins around frames 75–85 with a 0.2s
  xfade; if the shot is re-timed, re-find the flat frames by PNG file size.
- Dungeon flight lanes (floor: lane): 1: x=0, z 6→−24 · 2: x=−27, z 1→−38 ·
  3: x=−2, z 4→−32 · 4: x=5, z −11.5→−34 (trim clip to 2.9s — end wall) ·
  5: x=−13, z −5.5→−40 (trim 3.0s) · 6: x-lane z=−61, x −29→22 · 7: (0,−4)→(−12,9,−40)
  pan over lava · 8: (4,0)→(−6,−34) · 9: (0,0)→(−4,−34) · 10: (−4,2)→(−2,−32) ·
  11: (0,−12)→(−2.5,−29) slight up-tilt (avoid centering the beige Motherfungus stalk).
- Cyclops (floor 10): entering arena rect x[−11,11]·z[−69,−51] triggers gates +
  vault to (5,−60) ~1–2s later. Fresh page per take resets him. Best takes:
  45fps wide shot facing east for the slo-mo vault; retreating low shot while he
  advances (club slams, boulder at ≥9m); tracked orbit r≈9.5 around (2,−60).

## Editorial defaults (what "master editor" means here)

- Structure: cold-open beauty shot + title → city act (crossfades 0.6s) →
  diegetic transition INTO the portal (accel ease) → `fadewhite` 0.35 + boom →
  dungeon montage (hard cuts, ~3.4s/floor) → `fadeblack` 0.45 + boom → boss act
  (slo-mo reveal, attack, orbit) → `fadeblack` 1.0 → logo endcard 7.5s.
- Music (all `public/audio/music/g2-*.ogg`, 120s seamless loops): town =
  `g2-gamestart` from 11.5s (its swell must land on the castle arc); dungeon =
  `g2-nw-daythr` from 22.5s; boss = `g2-kh-dayfgt` from 7s; outro = `g2-gamestart`
  from 27.5s. 2s `acrossfade`s at act boundaries + synthesized `boom.wav`,
  final `loudnorm=I=-15.5:TP=-1.2`. Pick alternates by energy envelope
  (`ebur128` momentary loudness dump), not by name.
- Text: SPARSE. Blackletter (`oldengl.ttf`) only for the game name; Georgia
  italic for 3–4 short cards ("A city that lives." / "Descend eleven floors." /
  "Face what waits below."). Fonts are auto-copied next to `assemble.mjs` —
  **never use absolute `C:\` fontfile paths in argv-mode ffmpeg** (drive colon
  breaks the filter parser).
- Endcard: `logo_512x512.png` on black (logo already contains the name — add no
  duplicate title) + tagline + "Play free in your browser".

## Gameplay-trailer mode (v2 — `rig2.mjs` / `record2.mjs` / `assemble2.mjs`)

For REAL-GAMEPLAY footage (third-person hero on screen, actual combat), use the
v2 rig instead of the ghost camera. Built for `dreamion-trailer2.mp4` (2026-07).

- **Hero drive**: don't no-op physics — steer the real player: per-frame yaw
  easing toward waypoints + `engine.setTouchMove(0, gait)` (real collisions,
  walk anim); `toggleCamera()` for third person. Combat via the combat object
  (`__dungeon.combat().setMode/attack/fireRanged/selectSpellItem/beginCharge/
  releaseCast`) — key/mouse synthesis works too but the direct calls are the
  reliable path. Spell hotbar slots are EMPTY by default: `selectSpellItem`
  readies a rune directly (Digit4 does nothing).
- **VT patch v2** also virtualizes setTimeout/setInterval in manual mode (bow
  loose + cast timers stay frame-exact) and fakes `document.pointerLockElement`
  (combat mousedown gates on it) + fires `pointerlockchange` (kills the
  "Click to look around" hint).
- **Record against `vite preview` (port 2077), not the dev server** — user HMR
  reloads kill captures mid-shot; the QA hooks (`__dungeon`/`__town`/
  `__dreamEngine`) are NOT dev-gated so the prod build has them. `__dreamQA`/
  `__saves` ARE dev-only. Seed `dream_world_startup` visits in localStorage or
  the ship-intro cinematic hijacks the town mount and swallows keys.
- **Staging**: `__dungeon.stat(name, v)` sets attributes (added for trailers);
  `moveAgent` + `forceCharge` stages melee brawls — do NOT forceCharge for
  bow/spell floors (point-blank chaos), stage at 10-15 m instead. Per-floor
  weapon variety: swords/axes/hammer/morningstar, bows/crossbow,
  fire/ice/thunder/firestorm runes.
- **Third-person camera traps** (each cost a retake): the trailing camera sits
  4.2 m OPPOSITE the aim — keep the hero ≥5.5 m from walls/closed gates or the
  camera ends up inside them (portcullis bars across the lens); steep upward
  aim at a close colossal boss tips the camera into empty sky (hold 12-16 m,
  gravity-compensated eye aim y≈9.4 at 15 m, chest aim y≈5 when close); the
  boss's target id is **`'boss'`** (hp is balance-dependent — never match on
  hp); an unresolved `aim.boss` MUST no-op, never write NaN into yaw (NaN
  camera = black frames with live HUD, the #1 wasted-take cause); teleports
  set x/z only — a mid-stair teleport strands the hero UNDER the raised deck;
  STAIR CLIMBS clip the trailing camera through the flights — shoot them with
  the per-shot `firstPerson: true` option (user-approved for the castle scenes).
- Evening variants: `__town.setHour(19)` + ~1.5 s settle; villagers mid-walk to
  the tavern read as a living city. Keep HUD for dungeon/boss (gameplay
  authenticity), hide it for town beauty shots.

## Known traps (each cost a retake once)

- Vite dev server can reload the page mid-capture ("Execution context destroyed") —
  rare; just rerun the shot.
- Fog far plane is 78 — keep the camera within ~60 units of subjects; distant
  aerials fog out.
- `page.evaluate(stringOfArrowFn, args)` does NOT call the function — strings are
  evaluated as expressions and args ignored. perFrame hooks must be
  self-executing `(() => {...})()` strings.
- Second canvases (minimap/inventory) survive naive `*:not(canvas)` hiding.
- Maze corridor scans without interior bounds return void lanes outside the map.
- SendUserFile limit is 30 MiB — always make the preview encode.

When the world changes (new floors, moved landmarks, new bosses), re-scout
before recording; coordinates above are 2026-07 truth, not eternal truth. For a
new boss without `cy()`-style hooks, the tracked-camera pattern still works via
`monsters()` hp/id. See also memory `dreamion-cinematic-trailer-rig` and skills
`ultra-high-fidelity-assets` (asset look) / `g2-speech-model` (any spoken copy).
