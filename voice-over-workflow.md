# Voice-over workflow (TTS)

Local, free text-to-speech for every dialogue + ambient SVM line, in **English
and German**, with a distinct **voice per character** (Gothic-2 style). The
generated `.ogg`s are placeholders you overwrite later with production
recordings — same file names + folders, so no code changes when you swap them.

## Engine

- **[Piper](https://github.com/rhasspy/piper)** (`piper-tts`) — local, CPU-only,
  deterministic neural TTS with a large catalog of distinct **en_US / en_GB /
  de_DE** voices (chosen precisely because it covers both languages with many
  voices; Kokoro has ~no German, XTTS needs a GPU + reference clips).
- **[Argos Translate](https://github.com/argosopentech/argos-translate)** —
  offline en→de, to fill German text that isn't hand-authored yet.
- **ffmpeg** — encodes Piper's WAV to `.ogg` (already used by the music pipeline).

Everything runs locally and free. No cloud, no API keys.

## Commands

```bash
pnpm voice-over:todo        # checklist of what still needs a recording (existing)
pnpm voice-over:setup       # ONE-TIME: pip install piper-tts + argostranslate,
                            #   install the en→de model, download the cast's
                            #   Piper voice models into tools/piper/ (git-ignored)
pnpm voice-over:generate    # render every MISSING en/de line into public/speech/
```

Env vars for `voice-over:generate` (set them in a bash/git-bash shell):

| Var | Default | Meaning |
| --- | --- | --- |
| `VO_LOCALES` | `en,de` | which locales to render |
| `VO_DRY_RUN` | – | `1` = report what WOULD be generated, write nothing |
| `VO_LIMIT` | `0` | cap NEW files per locale (0 = no cap) — for a quick proof |
| `PYTHON` | `python` | interpreter used for the piper / argos helpers |

```bash
VO_DRY_RUN=1 pnpm voice-over:generate          # preview
VO_LOCALES=en VO_LIMIT=3 pnpm voice-over:generate   # render 3 English files to sample the voices
```

## Performance & resuming

`generate` **batches by voice**: each Piper model is loaded once and reused for
every line that shares it (loading the model is the slow part). A full en+de run
is minutes, not hours. It's also **resumable** — every `.ogg` is written as it's
made and existing files are skipped, so if a run is interrupted just run it again
and it continues where it stopped. Use `VO_LIMIT=N` for a quick sample first.

If `voice-over:setup` reports a model failed to download, just re-run it
(downloads use `curl` with retries and skip files already present). Requires
`piper-tts` ≥ 2.0 (uses `synthesize_wav`).

## Stage directions & sound cues are never voiced

Authored lines carry Gothic-style `(stage directions)` and `*sound cues*`
(e.g. `(contemptuous) With WHAT?`, `*a hungry snarl*`). The generator strips
those from the TTS input (`speechText`) so Piper never speaks them — the
on-screen **subtitle keeps them** (they're flavour), only the audio is cleaned.
A line that is *entirely* a direction/sound synthesizes nothing (skipped).

If you change how a line reads or find stray voiced directions, re-render just
the affected files with **`VO_PRUNE_DIRECTIONS=1 pnpm voice-over:generate`** — it
deletes every `.ogg` whose line contains a `(…)` or `*…*` and re-synths it clean.

## Where files land (and the runtime reads them back)

- **Dialogue** → `public/speech/<locale>/<npcId>/<LINE_ID>.ogg` — organised **by
  NPC**, so a character's whole part is one folder to overwrite.
- **SVM (ambient monolog)** → `public/speech/<locale>/svm/<voiceId>/<LINE_ID>.ogg`
  — organised **by voice** (`hero`, `guard`, `herald`, `townsfolkM`, …).

The loader falls back gracefully: `svm/<voiceId>/x.ogg` → `svm/x.ogg` →
`speech/<locale>/x.ogg`, and dialogue `<npcId>/x.ogg` → `speech/<locale>/x.ogg`.
A missing file just degrades to text-only. Generation is **idempotent** — it
only fills gaps and never overwrites a file already present (including flat
hand-recorded drops).

## The voice cast — `src/game/data/voices.ts`

One table maps every NPC + the hero + each SVM line to a named **voice**, and
each voice to its Piper model per locale. Re-cast freely: change a mapping,
delete the now-stale `.ogg`s, re-run `voice-over:generate`. A voice with empty
models (`monster`) is **non-speech** — roars/`*stage directions*` are skipped by
the generator (they get hand-made SFX).

## German text

English is the source. German comes from, in priority order:

1. hand-authored `DIA_<NPC>.de.ts` (always wins),
2. the machine cache `src/game/data/dialogs/auto-de.generated.ts`.

`voice-over:generate` auto-translates (offline Argos) any line with no German
yet, writes it to that cache (committed, reviewable), and voices it — so the
German audio has a matching German caption immediately. **Review the cache and
promote good lines into the hand-authored `DIA_*.de.ts` scripts** (per the
`g2-speech-model` skill); those override the machine text.

## Swapping in production recordings

Drop your `.ogg` at the exact path above (same LINE_ID). It's picked up
automatically, wins over the generated one, and `voice-over:generate` will skip
it from then on. Delete a generated file to have it re-rendered.
