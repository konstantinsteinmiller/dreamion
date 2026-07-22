import * as THREE from 'three'

/**
 * REAL MAN's 512² atlas — painted in canvas 2D, realistic register: soft
 * gradients, baked ambient occlusion, fabric folds and skin mottle instead of
 * the game's chunky pixel art. Layout mirrors model.ts:
 *
 *   v 0.78–1.00  head strip (face centred at u 0.25, hair top/back)
 *   v 0.42–0.755 torso (u 0–.5, linen tunic + belt) · arms (u .55–.77)
 *   v 0.02–0.42  legs (trousers → boots)
 *   right column patches: jaw/chin, hands, boot feet
 *
 * Filtering is LINEAR with mipmaps (the anti-motion-sickness rule bans
 * nearest-minify; linear is the safe, and here the intended, look).
 */

const S = 512
const Y = (v: number): number => (1 - v) * S
const X = (u: number): number => u * S

export const paintRealManTexture = (): THREE.CanvasTexture => {
  const cv = document.createElement('canvas')
  cv.width = S
  cv.height = S
  const g = cv.getContext('2d')!

  // ── helpers ────────────────────────────────────────────────────────────────
  const rect = (x: number, y: number, w: number, h: number, fill: string): void => { g.fillStyle = fill; g.fillRect(x, y, w, h) }
  const vGrad = (x: number, y: number, w: number, h: number, stops: Array<[number, string]>): void => {
    const gr = g.createLinearGradient(0, y, 0, y + h)
    for (const [o, c] of stops) gr.addColorStop(o, c)
    g.fillStyle = gr
    g.fillRect(x, y, w, h)
  }
  let seed = 811
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const mottle = (x: number, y: number, w: number, h: number, color: string, n: number, r0: number, r1: number, alpha: number): void => {
    g.fillStyle = color
    for (let i = 0; i < n; i++) {
      g.globalAlpha = alpha * (0.4 + rnd() * 0.6)
      const rr = r0 + rnd() * (r1 - r0)
      g.beginPath()
      g.arc(x + rnd() * w, y + rnd() * h, rr, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }
  const softLine = (x0: number, y0: number, x1: number, y1: number, w: number, color: string, alpha: number): void => {
    g.globalAlpha = alpha
    g.strokeStyle = color
    g.lineWidth = w
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
    g.globalAlpha = 1
  }

  const SKIN = '#c99b76'
  const SKIN_D = '#a87b5a'
  const SKIN_L = '#e0b58c'
  const CLOTH = '#b3a284'
  const CLOTH_D = '#8e7d61'
  const WOOL = '#6b5a48'
  const WOOL_D = '#52443655'
  const LEATHER = '#4a3423'
  const HAIR = '#3d2e1e'

  // base fill (any unmapped texel reads as shadowed cloth, never magenta)
  rect(0, 0, S, S, '#6a5c49')

  // ── HEAD STRIP (v .78–1) ───────────────────────────────────────────────────
  const hy = Y(1)
  const hh = Y(0.78) - Y(1)
  vGrad(0, hy, S / 2, hh, [[0, SKIN_D], [0.35, SKIN], [0.8, SKIN], [1, SKIN_D]])
  mottle(0, hy, S / 2, hh, SKIN_D, 260, 0.6, 1.6, 0.1) // pore mottle
  mottle(0, hy, S / 2, hh, SKIN_L, 160, 0.6, 1.5, 0.1)
  // hair: crown (above the brow ring) + back of the skull, combed strands
  const browY = Y(0.915)
  vGrad(0, hy, S / 2, browY - hy, [[0, '#2c2115'], [0.75, HAIR], [1, '#4a3826']])
  rect(0, hy, X(0.135), Y(0.795) - hy, HAIR) // back-left wrap (behind the ears)
  rect(X(0.365), hy, X(0.5) - X(0.365), Y(0.795) - hy, HAIR)
  for (let i = 0; i < 120; i++) {
    const x = rnd() * (S / 2)
    const inCrown = Y(1) + rnd() * (browY - hy) * 0.95
    softLine(x, inCrown, x + (rnd() - 0.5) * 4, inCrown + 6 + rnd() * 10, 1, rnd() < 0.5 ? '#241a10' : '#55402a', 0.5)
  }
  // temple/side burn fade
  softLine(X(0.14), browY, X(0.145), Y(0.82), 6, HAIR, 0.8)
  softLine(X(0.36), browY, X(0.355), Y(0.82), 6, HAIR, 0.8)
  // eye sockets + eyes (front centred at u .25 → x 128); eyes at v ≈ .878
  const eyeY = Y(0.878)
  for (const ex of [X(0.215), X(0.285)]) {
    mottle(ex - 7, eyeY - 6, 14, 12, SKIN_D, 14, 1.5, 3, 0.16) // socket shade
    g.fillStyle = '#efe6da'
    g.beginPath(); g.ellipse(ex, eyeY, 5.6, 3.1, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#5a4630' // hazel iris
    g.beginPath(); g.arc(ex, eyeY, 2.5, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#141210'
    g.beginPath(); g.arc(ex, eyeY, 1.2, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ffffff'
    g.globalAlpha = 0.7; g.beginPath(); g.arc(ex - 0.9, eyeY - 0.9, 0.6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1
    softLine(ex - 6, eyeY - 3.4, ex + 6, eyeY - 3.6, 1.6, '#7a5a40', 0.85) // upper lid
    softLine(ex - 6, eyeY - 7.5, ex + 6.5, eyeY - 8.6, 2.6, HAIR, 0.9) // brow
  }
  // nose shading (the wedge samples u .235–.265, v .855–.895)
  vGrad(X(0.235), Y(0.895), X(0.03), Y(0.855) - Y(0.895), [[0, SKIN], [1, SKIN_D]])
  softLine(X(0.243), Y(0.858), X(0.257), Y(0.858), 3, SKIN_D, 0.55) // nostril base
  // upper lip line at the very bottom of the head strip (meets the jaw shell)
  softLine(X(0.21), Y(0.783), X(0.29), Y(0.783), 2, '#8a5a45', 0.9)
  // cheek + jawline stubble
  mottle(X(0.15), Y(0.83), X(0.2), Y(0.78) - Y(0.83), '#4a3826', 420, 0.4, 0.8, 0.25)

  // ── JAW/CHIN PATCH (u .505–.61, v .762–.80) ───────────────────────────────
  const jx = X(0.505)
  const jw = X(0.61) - jx
  const jy = Y(0.8)
  const jh = Y(0.762) - jy
  vGrad(jx, jy, jw, jh, [[0, '#8a5a45'], [0.22, SKIN], [1, SKIN_D]]) // lower lip → chin
  mottle(jx, jy + jh * 0.3, jw, jh * 0.7, '#4a3826', 200, 0.4, 0.8, 0.3) // chin stubble

  // ── TORSO (u 0–.5, v .42–.755): linen tunic + belt ────────────────────────
  const ty = Y(0.755)
  const th = Y(0.42) - ty
  vGrad(0, ty, S / 2, th, [[0, '#c4b394'], [0.55, CLOTH], [1, CLOTH_D]])
  // weave
  for (let i = 0; i < 70; i++) softLine(0, ty + rnd() * th, S / 2, ty + rnd() * th, 0.6, i % 2 ? '#cdbc9d' : CLOTH_D, 0.12)
  // vertical fold shadows (soft, wider near the waist)
  for (const fx of [0.06, 0.14, 0.31, 0.4, 0.46]) {
    softLine(X(fx), ty + 8, X(fx + 0.01), ty + th - 30, 7, CLOTH_D, 0.35)
  }
  // side AO (the tube's u ends are the back seam — darken toward both ends)
  vGrad(0, ty, 26, th, [[0, '#00000000'], [1, '#00000000']])
  g.globalAlpha = 0.25; rect(0, ty, 22, th, '#4a3d2c'); rect(S / 2 - 22, ty, 22, th, '#4a3d2c'); g.globalAlpha = 1
  // chest lacing (front centre u .25)
  softLine(X(0.25), Y(0.75), X(0.25), Y(0.66), 3, '#7a6a50', 0.9)
  for (let i = 0; i < 4; i++) {
    const yy = Y(0.745) + i * 9
    softLine(X(0.235), yy, X(0.265), yy + 4, 1.6, '#5f5138', 0.9)
    softLine(X(0.265), yy, X(0.235), yy + 4, 1.6, '#5f5138', 0.9)
  }
  // collar shadow
  softLine(X(0.19), Y(0.752), X(0.31), Y(0.752), 4, CLOTH_D, 0.6)
  // BELT (v .45–.492) + buckle at the front
  vGrad(0, Y(0.492), S / 2, Y(0.45) - Y(0.492), [[0, '#5a4028'], [0.5, LEATHER], [1, '#2e2012']])
  rect(X(0.235), Y(0.49), X(0.03), Y(0.452) - Y(0.49), '#8a7a4a')
  rect(X(0.243), Y(0.482), X(0.014), Y(0.46) - Y(0.482), '#3a3020')
  // shirt hem under the belt
  vGrad(0, Y(0.45), S / 2, Y(0.42) - Y(0.45), [[0, CLOTH_D], [1, '#6e5f47']])

  // ── ARMS (u .55–.77, v .45–.75): sleeve → rolled cuff → skin ──────────────
  const ax = X(0.55)
  const aw = X(0.77) - ax
  vGrad(ax, Y(0.75), aw, Y(0.6) - Y(0.75), [[0, '#c4b394'], [1, CLOTH]]) // sleeves
  for (let i = 0; i < 5; i++) softLine(ax + rnd() * aw, Y(0.74), ax + rnd() * aw, Y(0.62), 4, CLOTH_D, 0.3)
  vGrad(ax, Y(0.62), aw, Y(0.6) - Y(0.62), [[0, CLOTH_D], [1, '#6e5f47']]) // rolled cuff at the elbow
  vGrad(ax, Y(0.6), aw, Y(0.45) - Y(0.6), [[0, SKIN], [0.7, SKIN], [1, SKIN_D]]) // forearms
  mottle(ax, Y(0.6), aw, Y(0.45) - Y(0.6), '#5a4630', 160, 0.4, 0.8, 0.2) // arm hair

  // ── HAND PATCH (u .79–.9, v .6–.72) ───────────────────────────────────────
  vGrad(X(0.79), Y(0.72), X(0.11), Y(0.6) - Y(0.72), [[0, SKIN_L], [0.5, SKIN], [1, SKIN_D]])
  for (let i = 0; i < 3; i++) softLine(X(0.8) + i * 14, Y(0.7), X(0.8) + i * 14, Y(0.63), 1.4, SKIN_D, 0.5) // knuckle grooves

  // ── LEGS (u 0–.5, v .02–.42): trousers → boots ────────────────────────────
  const ly = Y(0.42)
  vGrad(0, ly, S / 2, Y(0.21) - ly, [[0, '#786553'], [0.5, WOOL], [1, '#57493a']]) // trousers
  for (let i = 0; i < 8; i++) softLine(X(rnd() * 0.5), ly + 6, X(rnd() * 0.5), Y(0.23), 5, WOOL_D, 0.5)
  for (let i = 0; i < 60; i++) softLine(0, ly + rnd() * (Y(0.21) - ly), S / 2, ly + rnd() * (Y(0.21) - ly), 0.6, '#7d6b58', 0.1)
  // boot cuff (v .19–.215)
  vGrad(0, Y(0.215), S / 2, Y(0.19) - Y(0.215), [[0, '#5f4530'], [1, '#3a2919']])
  // boot shaft
  vGrad(0, Y(0.19), S / 2, Y(0.02) - Y(0.19), [[0, '#553d29'], [0.5, LEATHER], [1, '#241811']])
  mottle(0, Y(0.19), S / 2, Y(0.02) - Y(0.19), '#000000', 120, 1, 3, 0.12) // scuffed leather
  // front laces on each boot (front centres u .12 and .38)
  for (const cu of [0.12, 0.38]) {
    for (let i = 0; i < 5; i++) {
      const yy = Y(0.18) + i * 10
      softLine(X(cu - 0.015), yy, X(cu + 0.015), yy + 5, 1.6, '#1c1209', 0.9)
      softLine(X(cu + 0.015), yy, X(cu - 0.015), yy + 5, 1.6, '#1c1209', 0.9)
    }
  }

  // ── BOOT FOOT PATCH (u .79–.9, v .42–.5) ──────────────────────────────────
  vGrad(X(0.79), Y(0.5), X(0.11), Y(0.42) - Y(0.5), [[0, LEATHER], [1, '#1c1209']])

  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  return tex
}
