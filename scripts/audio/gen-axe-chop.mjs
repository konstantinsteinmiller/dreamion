/**
 * Synthesize the tree-chop impact SFX — a STEEL-ON-WOOD hit (axe biting a trunk):
 *
 *   node scripts/audio/gen-axe-chop.mjs   →  public/audio/sfx/axe-chop.ogg
 *
 * Replaces the old pitched-down `stone-cut` (which read as rock, not wood). The
 * hit layers, loudest-last: a woody pitch-dropping THOCK (the dominant body), a
 * short bright METAL ring (the blade's bite), a fibrous mid CRACK (splintering),
 * a low THUD (the mass of the blow) and a sharp attack CLICK. Fully synthesized
 * + deterministic, rendered to WAV, then encoded to .ogg with ffmpeg (already a
 * project dep). Re-run to regenerate byte-identically.
 */
import { writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve, dirname } from 'node:path'

const SR = 44100
const DUR = 0.26
const N = Math.floor(SR * DUR)
const OUT = resolve(process.cwd(), 'public/audio/sfx/axe-chop.ogg')

// deterministic noise (LCG) so re-runs are byte-identical
let seed = 0x9e37 >>> 0
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0xffffffff * 2 - 1 }
const noise = new Float64Array(N)
for (let i = 0; i < N; i++) noise[i] = rnd()

/** RBJ biquad over a buffer: type 'lp' (low-pass) or 'bp' (band-pass, peak≈Q). */
const biquad = (type, f0, Q, src) => {
  const w0 = (2 * Math.PI * f0) / SR, cos = Math.cos(w0), sin = Math.sin(w0), alpha = sin / (2 * Q)
  let b0, b1, b2, a0, a1, a2
  if (type === 'lp') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha }
  else { b0 = sin / 2; b1 = 0; b2 = -sin / 2; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
  const out = new Float64Array(src.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < src.length; i++) {
    const x = src[i]
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    out[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y
  }
  return out
}

const crack = biquad('bp', 1250, 1.4, noise) // fibrous splinter (mid band)
const thud = biquad('lp', 380, 0.8, noise) // low mass of the blow

// inharmonic partials of the steel head — bright, very fast decay
const METAL = [[1850, 0.05, 0.5], [2470, 0.04, 0.34], [3560, 0.03, 0.24], [4900, 0.022, 0.16]]

const buf = new Float64Array(N)
let phW = 0, phW2 = 0
for (let i = 0; i < N; i++) {
  const t = i / SR
  // WOOD thock: pitch drops ~285→95 Hz, + a woody upper partial
  const wf = 95 + 190 * Math.exp(-t / 0.018)
  phW += (2 * Math.PI * wf) / SR
  phW2 += (2 * Math.PI * (wf * 1.48)) / SR
  const woodEnv = Math.exp(-t / 0.05)
  const wood = (Math.sin(phW) * 0.9 + Math.sin(phW2) * 0.3) * woodEnv
  // METAL ring
  let m = 0
  for (const [f, dec, a] of METAL) m += Math.sin(2 * Math.PI * f * t) * Math.exp(-t / dec) * a
  // sharp broadband attack click
  const click = noise[i] * Math.exp(-t / 0.0016) * 0.7
  buf[i] = wood * 0.92 + m * 0.3 + click
    + crack[i] * Math.exp(-t / 0.03) * 0.5
    + thud[i] * Math.exp(-t / 0.06) * 0.55
}

// 0.4 ms fade-in (kill the start discontinuity) + 8 ms fade-out
const fin = Math.floor(SR * 0.0004), fout = Math.floor(SR * 0.008)
for (let i = 0; i < fin; i++) buf[i] *= i / fin
for (let i = 0; i < fout; i++) buf[N - 1 - i] *= i / fout

// normalize to 0.92 peak
let peak = 0
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(buf[i]))
const g = peak > 0 ? 0.92 / peak : 1

// 16-bit PCM mono WAV
const wav = Buffer.alloc(44 + N * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 2, 4); wav.write('WAVE', 8)
wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
wav.write('data', 36); wav.writeUInt32LE(N * 2, 40)
for (let i = 0; i < N; i++) {
  const s = Math.max(-1, Math.min(1, buf[i] * g))
  wav.writeInt16LE(Math.round(s * 32767), 44 + i * 2)
}

mkdirSync(dirname(OUT), { recursive: true })
const tmp = resolve(dirname(OUT), '_axe-chop.wav')
writeFileSync(tmp, wav)
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-c:a', 'libvorbis', '-q:a', '5', OUT], { stdio: 'inherit' })
rmSync(tmp, { force: true })
if (r.status !== 0) { console.error('ffmpeg failed'); process.exit(1) }
console.log(`✓ wrote ${OUT} (${DUR}s, ${N} samples)`)
