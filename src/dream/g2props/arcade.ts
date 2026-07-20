import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, grp, box, cyl, sphere, plane } from './kit'

/**
 * ARCADE MACHINE — the interactive cabinet the mini-games launch from. A retro
 * upright: a neon side-art body, a glowing CRT screen behind a dark bezel, a
 * lit marquee up top, and a control deck with a joystick + three buttons. Its
 * `[E]` (wired scene-side, gated by the MINIGAMES_ENABLED flag) opens the game
 * chooser. Origin on the ground, front faces +z. Reinterpreted, not a G2 asset.
 */
const buildArcade = (): THREE.Group => {
  const g = grp()
  const bodyTex = tex('arcade-cabinet', 1, 2)
  const dark = tex('iron-forge') // dark metal for bezel/base/controls
  const black = flat(0x14121c)
  const W = 0.72, D = 0.6

  // plinth + body
  box(g, 0, 0.08, 0, W, 0.16, D, black)
  box(g, 0, 0.86, 0, W, 1.4, D, bodyTex) // main body (y 0.16 … 1.56)
  // side art reads on the sides; front gets the screen + controls below

  // ── marquee (lit title banner) on top ──
  box(g, 0, 1.66, 0, W, 0.24, D * 0.9, black)
  plane(g, 0, 1.66, D * 0.45 + 0.01, W - 0.06, 0.2, texD('arcade-marquee', 1, 1))

  // ── screen: a dark bezel box with the glowing display on its front ──
  const screenY = 1.22
  box(g, 0, screenY, D * 0.28, W - 0.08, 0.52, 0.1, black) // bezel
  plane(g, 0, screenY, D * 0.28 + 0.052, W - 0.2, 0.42, texD('arcade-screen', 1, 1))

  // ── control deck: an angled panel jutting out front, with a joystick + 3 buttons ──
  const deck = box(g, 0, 0.9, D * 0.42, W - 0.06, 0.12, 0.34, dark)
  deck.rotation.x = -0.5 // tilt the deck toward the player
  // joystick: a short shaft + a red ball
  cyl(g, -0.16, 1.0, D * 0.5, 0.02, 0.03, 0.12, 8, black)
  sphere(g, -0.16, 1.07, D * 0.52, 0.045, flat(0xd83a3a), 10, 8)
  // three arcade buttons (recessed cylinders, bright caps)
  const btn = [0xffcf3a, 0x3ad8ff, 0x8a6ad8]
  btn.forEach((c, i) => {
    cyl(g, 0.02 + i * 0.11, 0.99, D * 0.5, 0.035, 0.035, 0.03, 10, black)
    cyl(g, 0.02 + i * 0.11, 1.01, D * 0.51, 0.03, 0.03, 0.02, 10, flat(c))
  })
  // coin slot on the front pillar
  box(g, 0.24, 0.68, D * 0.3 + 0.04, 0.06, 0.1, 0.02, black)
  box(g, 0.24, 0.68, D * 0.3 + 0.05, 0.03, 0.02, 0.01, flat(0x8a8a90)) // slot mouth

  return g
}

export const ARCADE_PROPS: G2Prop[] = [
  {
    id: 'arcadeMachine',
    name: 'Arcade Machine',
    usage: 'A cabinet of quick diversions — press E to pick a mini-game.',
    kind: 'mob',
    category: 'decor',
    footprint: 0.5,
    build: buildArcade
  }
]
