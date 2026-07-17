#!/usr/bin/env node
// Convert a Gothic-2 DirectMusic segment (.sgt) into a seamless quiet ogg
// loop for public/audio/music/.
//
//   node scripts/music/convert-g2-music.mjs <Segment.sgt> <out-name> [opts]
//
//   <Segment.sgt>  segment file name, resolved against --src (or a path)
//   <out-name>     output base name → public/audio/music/<out-name>.ogg
//
//   --src <dir>    music folder holding the .sgt + .sty + .dls files
//                  (default: the G2 modkit NewWorld folder)
//   --loop <sec>   loop length in seconds                    (default 120)
//   --fade <sec>   loop crossfade length in seconds          (default 6)
//   --gain <dB>    gain applied before encoding              (default 3)
//
// Examples:
//   node scripts/music/convert-g2-music.mjs KH_DayStd.sgt ambient-town
//   node scripts/music/convert-g2-music.mjs ADW_Day_Std.sgt ambient-addon \
//        --src "C:/Users/konst/Desktop/G2Modding/_work/data/Music/AddonWorld"
//
// How it works:
//   1. dmrender (libdmusic, the OpenGothic DirectMusic renderer) renders the
//      segment to wav. QUIRK: dmrender counts interleaved samples against the
//      requested length, so stereo needs `-l` = 2 × wanted seconds.
//   2. ffmpeg builds a seamless loop: the piece's last <fade> seconds are
//      crossfaded (triangular curves) into its first <fade> seconds, so the
//      file's end is sample-continuous with its start when `loop=true`.
//   3. Encoded as Vorbis q2 (~96 kbps) — ambient level, small download.
//
// dmrender is auto-downloaded from the libdmusic GitHub release into
// scripts/music/.dmusic-cache/ on first run (or set DMRENDER_PATH).

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '../..')

const DEFAULT_SRC = 'C:/Users/konst/Desktop/G2Modding/_work/data/Music/NewWorld'
const DMUSIC_ZIP_URL =
  'https://github.com/frabert/libdmusic/releases/download/libdmusic-v0.1.5.24/dmusic-0.1.5-win64.zip'

const args = process.argv.slice(2)
const positional = []
const opts = { src: DEFAULT_SRC, loop: 120, fade: 6, gain: 3 }
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--src') opts.src = args[++i]
  else if (args[i] === '--loop') opts.loop = Number(args[++i])
  else if (args[i] === '--fade') opts.fade = Number(args[++i])
  else if (args[i] === '--gain') opts.gain = Number(args[++i])
  else positional.push(args[i])
}
const [segment, outName] = positional
if (!segment || !outName) {
  console.error('usage: convert-g2-music.mjs <Segment.sgt> <out-name> [--src dir] [--loop 120] [--fade 6] [--gain 3]')
  process.exit(1)
}

const segPath = isAbsolute(segment) ? segment : join(opts.src, segment)
const srcDir = dirname(segPath)
if (!existsSync(segPath)) {
  console.error(`segment not found: ${segPath}`)
  process.exit(1)
}

// ── locate / fetch dmrender ─────────────────────────────────────────────────
const findDmrender = async () => {
  if (process.env.DMRENDER_PATH && existsSync(process.env.DMRENDER_PATH)) {
    return process.env.DMRENDER_PATH
  }
  const cacheDir = join(here, '.dmusic-cache')
  const exe = join(cacheDir, 'dmusic-0.1.5-win64/bin/dmrender.exe')
  if (existsSync(exe)) return exe
  console.log('downloading dmrender (libdmusic release)...')
  mkdirSync(cacheDir, { recursive: true })
  const res = await fetch(DMUSIC_ZIP_URL)
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`)
  const zipPath = join(cacheDir, 'dmusic.zip')
  writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()))
  execFileSync('powershell', ['-NoProfile', '-Command',
    `Expand-Archive -Force -LiteralPath "${zipPath}" -DestinationPath "${cacheDir}"`])
  rmSync(zipPath)
  if (!existsSync(exe)) throw new Error('dmrender.exe missing after unzip')
  return exe
}

// ── render + loop + encode ──────────────────────────────────────────────────
const dmrender = await findDmrender()
const total = opts.loop + opts.fade
const wav = join(tmpdir(), `g2music-${outName}.wav`)
const outOgg = join(repoRoot, 'public/audio/music', `${outName}.ogg`)

console.log(`rendering ${segment} (${total}s)...`)
// cwd must be the music folder so the segment finds its .sty/.dls references.
// `-l` doubled: dmrender counts stereo samples against the length (see top).
execFileSync(dmrender, ['-l', String(total * 2), '-s', '44100', '-c', '2', segPath, wav],
  { cwd: srcDir, stdio: ['ignore', 'ignore', 'inherit'] })

console.log(`building ${opts.loop}s seamless loop → ${outOgg}`)
const F = opts.fade
const N = opts.loop
const graph =
  `[0:a]volume=${opts.gain}dB[g];[g]asplit=3[a][b][c];` +
  `[a]atrim=0:${F},asetpts=PTS-STARTPTS[head];` +
  `[b]atrim=${F}:${N},asetpts=PTS-STARTPTS[mid];` +
  `[c]atrim=${N}:${N + F},asetpts=PTS-STARTPTS[tail];` +
  `[tail][head]acrossfade=d=${F}:c1=tri:c2=tri[x];` +
  `[x][mid]concat=n=2:v=0:a=1[out]`
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', wav,
  '-filter_complex', graph, '-map', '[out]', '-c:a', 'libvorbis', '-q:a', '2', outOgg],
  { stdio: 'inherit' })
rmSync(wav)

console.log('done. Remember: new tracks need an AMBIENT_TRACK_FILES entry in src/use/useSound.ts')
