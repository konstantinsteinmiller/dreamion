# Sound TODO — Dreamion

Drop files into `public/audio/sfx/` (one-shots) or `public/audio/`
(music/ambience). Call sites already use FINAL names where marked; the rest
currently reuse epicrolla placeholder SFX and swap over by changing the name
in `DreamScene.vue` once the file exists.

| File | Used for | Current fallback |
| --- | --- | --- |
| `shard-pickup.ogg` | collecting a dream shard | `level-up.ogg` (placeholder in use) |
| `dream-complete.ogg` | all shards found | `win.ogg` (placeholder in use) |
| `footstep-grass-1..3.ogg` | walking on grass/dirt (pitch-varied) | none — silent |
| `footstep-stone-1..3.ogg` | walking on paving/wood | none — silent |
| `jump.ogg` / `land.ogg` | jump start / landing thud | none — silent |
| `night-ambience.ogg` (loop) | crickets + wind bed for the whole scene | none — silent |
| `dream-theme.ogg` (loop) | soft dreamy music bed (very low volume) | none — silent |
| `npc-mumble.ogg` | the stranger's sleepy mumble when near | none — silent |
| `water-lap.ogg` (loop, positional) | pool ambience | none — silent |

Style: soft, dreamy, low-volume night palette — no harsh transients; loops
must be seamless. Keep one-shots < 1 s, ambience loops 10–30 s, OGG ~96 kbps.
