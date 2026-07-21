/**
 * DRAGON — the deep's apex BOSS: a great charcoal-and-ember wyrm, vast tattered
 * membrane wings spread behind it, a horned crested skull with a fire-lit maw and
 * a molten-gold slit eye, a long muscular scaled neck and body, clawed forelegs
 * planted wide, a spike-ridged tail curling out behind, throat and jaws glowing
 * with inner furnace-fire, embers and smoke rising. Faces LEFT (horned head +
 * fire-maw low-front). The walk frame beats the wings + gouts brighter fire; the
 * back frame is the wing membranes, spined back and horn-crown from behind — no
 * face, no fire-maw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#3a2b2a')      // charcoal-red scaled hide
const HIDE_D = hex('#241a1a')    // shadowed hide
const HIDE_DD = shade(hex('#241a1a'), 0.6) // deep void
const HIDE_L = hex('#5c3f38')    // lit hide
const HIDE_LL = hex('#84594a')   // sunlit ridge
const EMBER = hex('#8a2c1c')     // ember-red scale glow
const EMBER_L = hex('#c85a2c')   // hot ember
const BELLY = hex('#7a5a3a')     // tan armored belly plates
const BELLY_L = hex('#a5824f')
const WING = hex('#402a2c')      // wing membrane
const WING_D = hex('#281a1c')
const WING_L = hex('#6a4038')    // lit membrane
const WING_E = hex('#a03820')    // ember-lit membrane edge
const HORN = hex('#241f22')      // black horns / spines
const HORN_L = hex('#4a4046')
const CLAW = hex('#1c1618')      // black claws
const CLAW_L = hex('#5a5054')
const FIRE = hex('#ff8a1e')      // furnace fire
const FIRE_C = hex('#ffe86a')    // hot fire core
const FIRE_D = hex('#c23a10')    // deep fire
const EYE = hex('#ffcf3a')       // molten-gold eye
const MOUTH = hex('#0f0706')     // maw void
const FANG = hex('#efe6cf')      // ivory fangs
const SMOKE = hex('#2a2426')     // smoke
const OUT = [10, 7, 8, 255]      // near-black outline

const draw = (walk, back) => (S) => {
  const W = 76 * S, H = 60 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 1102 : back ? 1103 : 1101)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const beat = walk ? -3 * S : 0 // wings lift on the walk frame

  // ═══ WINGS — vast membrane fans behind the body (drawn first, behind) ═══
  const wing = (rootX, rootY, dir, lift) => {
    // finger struts radiating up-and-out
    const tips = [
      [rootX + dir * 6, rootY - 22 + lift / S],
      [rootX + dir * 15, rootY - 20 + lift / S],
      [rootX + dir * 22, rootY - 13 + lift / S],
      [rootX + dir * 25, rootY - 4 + lift / S],
      [rootX + dir * 22, rootY + 4]
    ]
    // membrane between consecutive struts
    for (let i = 0; i < tips.length - 1; i++) {
      img.tri(rootX * S, rootY * S, tips[i][0] * S, tips[i][1] * S, tips[i + 1][0] * S, tips[i + 1][1] * S, i % 2 ? WING : WING_D)
    }
    img.tri(rootX * S, rootY * S, tips[0][0] * S, tips[0][1] * S, tips[1][0] * S, tips[1][1] * S, WING_L) // upper lit membrane
    img.speckle(rnd, WING_D, 0.1, Math.min(rootX, tips[2][0]) * S, (rootY - 22) * S, Math.max(rootX, tips[3][0]) * S, (rootY + 4) * S)
    // struts (bone fingers)
    for (const t of tips) img.line(rootX * S, rootY * S, t[0] * S, t[1] * S, back ? HORN : HORN_L, Math.max(1, Math.round(1.6 * S)))
    // ember-lit trailing edge + torn membrane notches
    for (let i = 0; i < tips.length - 1; i++) {
      img.line(tips[i][0] * S, tips[i][1] * S, tips[i + 1][0] * S, tips[i + 1][1] * S, i === 3 ? WING_E : WING_L, TH)
    }
    if (S >= 2) for (const t of tips) img.set(t[0] * S, t[1] * S, HORN_L) // claw at each fingertip
  }
  // far wing (dimmer, higher), then near wing
  wing(46, 30, 1, beat * 0.7)
  wing(40, 32, 1, beat)

  // ═══ SPIKED TAIL curling out to the right ═══
  const tail = [[46, 42], [54, 44], [62, 42], [68, 46]]
  for (let i = 0; i < tail.length - 1; i++) {
    const th = 6 - i * 1.4
    img.line(...P(...tail[i]), ...P(...tail[i + 1]), HIDE, Math.max(2, Math.round(th * S)))
    img.line(...P(tail[i][0], tail[i][1] - th * 0.3), ...P(tail[i + 1][0], tail[i + 1][1] - th * 0.3), HIDE_L, TH)
  }
  // tail spade + spikes
  img.tri(...P(68, 44), ...P(72, 47), ...P(68, 49), HIDE_L)
  for (let i = 0; i < 4; i++) { const t = i / 4, tx = 46 + t * 20, ty = 42 - (4 - i * 0.8); img.tri(...P(tx - 1, ty + 1.5), ...P(tx, ty), ...P(tx + 1, ty + 1.5), i % 2 ? HORN : HORN_L) }

  // ═══ HIND LEG (far) + BODY ═══
  img.rect(46 * S, 44 * S, 8 * S, 12 * S, HIDE_D)                 // far thigh
  img.ellipse(...P(50, 44), 6 * S, 5 * S, HIDE_D)
  img.rect(44 * S, 54 * S, 8 * S, 4 * S, HIDE_DD)                 // far foot
  for (let k = 0; k < 3; k++) img.tri((44 + k * 2.2) * S, 58 * S, (45 + k * 2.2) * S, 55 * S, (46 + k * 2.2) * S, 58 * S, CLAW)

  // ═══ BODY — a muscular scaled barrel ═══
  img.ellipse(...P(38, 40), 18 * S, 12 * S, HIDE)
  img.ellipse(...P(30, 32), 11 * S, 7 * S, HIDE)                 // chest/shoulder
  img.ellipse(...P(44, 44), 12 * S, 6 * S, HIDE_D)             // haunch shadow
  img.ellipse(...P(32, 30), 12 * S, 3.4 * S, HIDE_L)          // lit upper back
  img.ellipse(...P(28, 27), 6 * S, 2 * S, HIDE_LL)
  if (!back) {
    // tan armored belly plates
    img.ellipse(...P(30, 46), 11 * S, 5 * S, BELLY)
    for (let i = 0; i < 6; i++) img.line((22 + i * 3) * S, 43 * S, (22 + i * 3) * S, 50 * S, BELLY_L, TH)
    // ember cracks glowing between the chest scales
    img.line(...P(26, 34), ...P(30, 40), EMBER, TH); img.set(...P(28, 37), EMBER_L)
    img.line(...P(34, 36), ...P(37, 42), EMBER, TH)
  } else img.ellipse(...P(36, 46), 12 * S, 4 * S, HIDE_DD)     // shadowed underbelly from behind
  img.speckle(rnd, HIDE_D, 0.12, 22 * S, 28 * S, 56 * S, 52 * S) // scale grain
  img.speckle(rnd, EMBER, 0.04, 24 * S, 30 * S, 48 * S, 46 * S)  // ember flecks
  img.speckle(rnd, HIDE_LL, 0.05, 24 * S, 28 * S, 44 * S, 38 * S)
  // dorsal spine ridge over the back to the tail
  const ridge = [[24, 28], [30, 26], [36, 26], [42, 29], [46, 40]]
  for (let i = 0; i < ridge.length; i++) { const [rx, ry] = ridge[i]; img.tri(...P(rx - 1.6, ry), ...P(rx, ry - 5 + i * 0.4), ...P(rx + 1.6, ry), i % 2 ? HORN : HORN_L) }

  // ═══ NEAR FORELEG — clawed, planted ═══
  img.rect(26 * S, 42 * S, 7 * S, 12 * S, HIDE)
  img.ellipse(...P(29, 42), 5 * S, 4.4 * S, HIDE_L)             // shoulder
  img.rect(24 * S, 42 * S, 2 * S, 11 * S, HIDE_LL)             // lit front edge
  img.rect(24 * S, 54 * S, 8 * S, 4 * S, HIDE_D)               // foot
  for (let k = 0; k < 4; k++) img.tri((23 + k * 2.2) * S, 58 * S, (24 + k * 2.2) * S, 54.5 * S, (25 + k * 2.2) * S, 58 * S, CLAW)
  if (S >= 2) for (let k = 0; k < 4; k++) img.set((23.4 + k * 2.2) * S, 57.4 * S, CLAW_L)

  // ═══ NECK sweeping up-left to the head ═══
  const nk = [[26, 32], [22, 26], [17, 21], [13, 17]]
  for (let i = 0; i < nk.length - 1; i++) {
    const th = 8 - i * 1.5
    img.line(...P(...nk[i]), ...P(...nk[i + 1]), HIDE, Math.max(2, Math.round(th * S)))
    img.line(...P(nk[i][0], nk[i][1] - th * 0.3), ...P(nk[i + 1][0], nk[i + 1][1] - th * 0.3), HIDE_L, TH)
    if (!back) img.line(...P(nk[i][0], nk[i][1] + th * 0.3), ...P(nk[i + 1][0], nk[i + 1][1] + th * 0.3), BELLY, TH) // throat plates
    img.tri(...P(nk[i][0] - 0.8, nk[i][1] - th * 0.4), ...P(nk[i][0], nk[i][1] - th * 0.4 - 2.5), ...P(nk[i][0] + 0.8, nk[i][1] - th * 0.4), i % 2 ? HORN : HORN_L) // neck spines
  }

  if (!back) {
    // ═══ HEAD — horned, crested, fire-lit maw (faces LEFT) ═══
    img.ellipse(...P(12, 16), 5.5 * S, 4.4 * S, HIDE)            // skull
    img.ellipse(...P(13, 13), 4.6 * S, 2 * S, HIDE_L)          // lit brow crest
    img.ellipse(...P(7, 18), 5 * S, 2.4 * S, HIDE)            // long snout
    img.ellipse(...P(7, 16.6), 4.4 * S, 1.2 * S, HIDE_L)
    // back-swept horns + cheek spikes
    img.tri(...P(15, 13), ...P(23, 8), ...P(16.5, 14), HORN)
    img.tri(...P(16, 15), ...P(24, 13), ...P(17, 16.5), HORN_L)
    img.tri(...P(13, 11.5), ...P(15, 6), ...P(14.5, 12), HORN)  // upper horn
    img.line(...P(15, 13), ...P(23, 8), HORN_L, TH)
    // fire-lit MAW — a glowing furnace of a mouth
    img.ellipse(...P(6, 20), 5 * S, 2.6 * S, shade(FIRE_D, 0.9)) // outer maw glow
    img.tri(...P(1.5, 19.5), ...P(11, 18.5), ...P(11, 22), MOUTH)
    img.ellipse(...P(6, 20.5), 3.4 * S, 1.4 * S, FIRE)          // fire in the throat
    img.ellipse(...P(6, 20.5), 1.8 * S, 0.8 * S, FIRE_C)
    // fangs over the fire
    for (let k = 0; k < 5; k++) {
      const tx = 2.4 + k * 1.6
      img.tri(tx * S, 18.8 * S, (tx + 0.4) * S, 20.4 * S, (tx + 0.8) * S, 18.8 * S, FANG)
      img.tri((tx + 0.4) * S, 22 * S, (tx + 0.8) * S, 20.6 * S, (tx + 1.2) * S, 22 * S, FANG)
    }
    // molten-gold slit eye
    img.ellipse(...P(12.5, 15.5), 1.9 * S, 1.7 * S, MOUTH)
    img.ellipse(...P(12.5, 15.5), 1.3 * S, 1.3 * S, EYE)
    img.rect(12.2 * S, 14.6 * S, 0.7 * S, 2 * S, MOUTH)         // slit pupil
    img.set(...P(11.9, 14.9), [255, 255, 235, 255])
    // nostril with a wisp of smoke/fire
    img.set(...P(3, 17.4), FIRE_D)
    if (S >= 2) { img.set(...P(2.6, 15.8), SMOKE); img.set(...P(3.2, 14.4), SMOKE) }
    // gouted fire brightens + flares on the walk frame
    if (walk) {
      img.ellipse(...P(2, 20), 3 * S, 2.2 * S, FIRE)
      img.ellipse(...P(0.5, 20), 2 * S, 1.4 * S, FIRE_C)
      img.set(...P(1, 18), FIRE_C)
    }
  } else {
    // ═══ BACK VIEW — horn-crown + skull-back, neck spines, no face/fire ═══
    img.ellipse(...P(13, 16), 5.4 * S, 4.4 * S, HIDE)
    img.ellipse(...P(13, 13.5), 4.4 * S, 2 * S, HIDE_L)
    img.tri(...P(11, 12), ...P(9, 6), ...P(12.5, 13), HORN)     // horns from behind
    img.tri(...P(15, 12), ...P(17, 6), ...P(16.5, 13), HORN)
    img.tri(...P(13, 11), ...P(13, 6.5), ...P(14, 12), HORN_L)  // center crest spine
    img.speckle(rnd, HIDE_D, 0.12, 9 * S, 13 * S, 18 * S, 20 * S)
    img.line(...P(13, 14), ...P(26, 30), HIDE_DD, 1)           // nape/spine seam
  }

  // ═══ EMBERS + SMOKE drifting up (VFX, drawn on top) ═══
  const embers = [[10, 8], [18, 4], [6, 12], [22, 10], [14, 2]]
  for (let i = 0; i < embers.length; i++) {
    if (walk && i % 2) continue
    img.set(embers[i][0] * S, embers[i][1] * S, i % 2 ? EMBER_L : FIRE_C)
    if (S >= 2 && !back) img.set((embers[i][0] + 0.4) * S, (embers[i][1] + 0.5) * S, SMOKE)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-dragon', draw: draw(false, false) },
  { name: 'monster-dragon-walk', draw: draw(true, false) },
  { name: 'monster-dragon-back', draw: draw(false, true) }
]
