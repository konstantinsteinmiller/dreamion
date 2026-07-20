/**
 * WEAPON ITEM ICONS — 16×S cutout inventory sprites for the expanded arms roster
 * (the historically-correct swords / dex blades / blunt / polearms sold by
 * Bjoern). Cutouts: `wrap:false`, `authored4x` — hard alpha edges survive the
 * Scale2x clamp, and the S≥2 / S≥4 branches add real fuller lines, rivets and
 * rune glints, not just a bigger blur. Every icon ends with `img.outline()`, the
 * signature dark contour that makes it read in the grid.
 *
 * Weapons are drawn VERTICAL (grip at the bottom, business-end up) — the 3D
 * avatar shows a generic blade regardless, so the icon orientation is free and
 * vertical reads cleanest for polearms + hammers.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const C = {
  steel: hex('#c8d0dc'), steelL: hex('#e8eef6'), steelD: hex('#8a94a4'), steelDD: hex('#59616f'),
  iron: hex('#9aa2ae'), ironD: hex('#5e6674'), dark: hex('#33373f'),
  wood: hex('#8a5a30'), woodD: hex('#5a3a1c'), woodL: hex('#a5713a'),
  gold: hex('#e8b23a'), goldD: hex('#a87818'), gem: hex('#cf2f2f'), rune: hex('#6fd0ff'),
  bronze: hex('#b98a4a')
}

/** Draw in 0..16 space, scaled by S. Widths/heights round to ≥1 texel. */
const mk = (S) => {
  const img = new Img(16 * S, 16 * S)
  const px = (x, y, w, h, col) => img.rect(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S)), col)
  const dot = (x, y, col) => img.set(Math.round(x * S), Math.round(y * S), col)
  return { img, px, dot }
}

/** grip + cross-guard + pommel at the bottom, centred on x=8. */
const hilt = (px, dot, S, guardHalf, guardC = C.gold, pommelC = C.goldD, gripC = C.woodD) => {
  px(7.4, 11, 1.2, 3, gripC) // grip
  if (S >= 2) px(7.4, 11, 0.4, 3, shade(gripC, 1.35)) // wrap highlight
  px(8 - guardHalf, 10, guardHalf * 2, 1, guardC) // cross guard
  if (S >= 2) dot(8 - guardHalf + 0.2, 10.2, shade(guardC, 1.35))
  px(7.5, 14, 1, 1, pommelC) // pommel
}

/** A straight vertical blade from y=(10-len) up to y=10, centred, width `w`. */
const straightBlade = (px, dot, S, len, w, blade, bladeD, fuller = true) => {
  const top = 10 - len, cx = 8
  px(cx - w / 2, top, w, len, blade)
  px(cx - w / 2, top, Math.max(0.4, w * 0.35), len, shade(blade, 1.28)) // lit edge (left)
  px(cx + w / 2 - Math.max(0.4, w * 0.3), top, Math.max(0.4, w * 0.3), len, bladeD) // shade edge (right)
  if (fuller && S >= 2) px(cx - 0.2, top + 0.6, 0.4, len - 1.2, shade(bladeD, 0.85)) // fuller groove
  // tapered point
  px(cx - w / 4, top - 0.6, w / 2, 0.7, blade)
}

// ── the icon builders, one per weapon (all end with outline) ──
const finish = (img) => { img.outline(); return img }

const sword = (len, w, blade, bladeD, opts = {}) => (S) => {
  const { img, px, dot } = mk(S)
  straightBlade(px, dot, S, len, w, blade, bladeD, opts.fuller !== false)
  if (opts.runes && S >= 2) for (let i = 1; i < len - 1; i += 2) dot(8, 10 - i, C.rune) // rune notches
  hilt(px, dot, S, opts.guardHalf ?? 2, opts.guard ?? C.gold, opts.pommel ?? C.goldD)
  if (opts.gem) dot(8, 9.6, C.gem)
  return finish(img)
}

/** A curved single-edge blade (sabre/scimitar): the spine bows to one side. */
const curved = (len, blade, bladeD, bow, opts = {}) => (S) => {
  const { img, px, dot } = mk(S)
  const top = 10 - len
  for (let i = 0; i < len; i++) {
    const y = 10 - i
    const off = Math.sin((i / len) * Math.PI * 0.9) * bow // bows right, then back
    const x = 8 + off
    px(x - 0.6, y, 1.4, 1, blade)
    px(x + 0.5, y, 0.4, 1, bladeD) // outer (back) edge shade
    if (S >= 2) dot(x - 0.7, y + 0.2, shade(blade, 1.3)) // inner cutting edge highlight
  }
  px(8 + bow - 0.2, top - 0.4, 0.7, 0.7, blade) // tip
  hilt(px, dot, S, opts.guardHalf ?? 1.6, opts.guard ?? C.gold, opts.pommel ?? C.goldD)
  return finish(img)
}

/** A wavy flamberge blade — undulating edges. */
const wavy = (len, blade, bladeD) => (S) => {
  const { img, px, dot } = mk(S)
  const top = 10 - len
  for (let i = 0; i < len; i++) {
    const y = 10 - i
    const w = 1.6 + Math.sin(i * 1.4) * 0.5 // undulate the width
    px(8 - w / 2, y, w, 1, blade)
    px(8 - w / 2, y, 0.4, 1, shade(blade, 1.28))
    px(8 + w / 2 - 0.3, y, 0.3, 1, bladeD)
  }
  px(7.7, top - 0.6, 0.7, 0.7, blade)
  hilt(px, dot, S, 2.1, C.gold, C.goldD)
  return finish(img)
}

/** A long wooden haft up the middle; `headDraw(px,dot,S)` puts the head on top. */
const hafted = (headDraw, opts = {}) => (S) => {
  const { img, px, dot } = mk(S)
  const haftTop = opts.haftTop ?? 5
  px(7.5, haftTop, 1, 15 - haftTop, C.wood) // haft
  if (S >= 2) px(7.5, haftTop, 0.35, 15 - haftTop, C.woodL) // lit side
  headDraw(px, dot, S)
  return finish(img)
}

// blunt heads (sit around y=2..6 on the haft)
const maceHead = (px, dot, S) => { // flanged steel head
  px(6.3, 2.6, 3.4, 3.2, C.iron)
  px(6.3, 2.6, 1.2, 3.2, C.steel)
  for (const y of [3, 4.2, 5.4]) { px(5.6, y, 0.8, 0.7, C.ironD); px(9.6, y, 0.8, 0.7, C.ironD) } // side flanges
  if (S >= 2) dot(6.8, 3.1, C.steelL)
}
const hammerHead = (px, dot, S, big = 1) => {
  const w = 4.6 * big, h = 2.6 * big, x = 8 - w / 2, y = 4 - (h - 2.2)
  px(x, y, w, h, C.iron)
  px(x, y, w, Math.max(0.5, h * 0.35), C.steel) // lit top face
  px(x, y + h - 0.6, w, 0.6, C.ironD)
  px(8 - 0.7, y + 0.4, 1.4, 0.5, C.gold) // band
  if (S >= 4) for (let i = 0; i < 3; i++) dot(x + 0.6 + i * 1.5, y + 0.5, C.dark) // rivets
}
const spikedHead = (px, dot, S) => { // spiked ball (morning-star-ish, darker)
  px(6.4, 2.8, 3.2, 3, C.ironD)
  px(6.9, 3.2, 1.4, 1.4, C.iron)
  for (const [sx, sy] of [[5.4, 3.4], [9.6, 3.4], [6.2, 1.9], [8.8, 1.9], [6.2, 5.7], [8.8, 5.7]]) px(sx, sy, 0.9, 0.9, C.steelD)
}

// polearm heads (long haft; head at the very top)
const spearHead = (px, dot, S) => { // leaf point
  px(7.3, 1.4, 1.4, 3.6, C.steel)
  px(7.3, 1.4, 0.5, 3.6, C.steelL)
  px(8.5, 2, 0.5, 3, C.steelD)
  px(7.6, 0.7, 0.8, 0.9, C.steel) // tip
  px(7.1, 4.6, 1.8, 0.5, C.bronze) // socket
}
const halberdHead = (px, dot, S) => { // axe blade + top spike + rear hook
  px(7.4, 0.6, 1, 3.2, C.steel) // top spike
  px(8.6, 2, 3, 2.4, C.iron); px(8.6, 2, 3, 0.7, C.steelL) // axe blade (right)
  px(5.6, 3, 1.6, 1.4, C.ironD) // rear hook (left)
  px(7.1, 4.4, 1.8, 0.5, C.bronze)
}
const glaiveHead = (px, dot, S) => { // long single curved blade
  for (let i = 0; i < 5; i++) { const y = 4.4 - i; px(8, y, 1.6 - i * 0.15, 1, C.steel); px(8, y, 0.5, 1, C.steelL) }
  px(8.1, 0.6, 0.9, 1, C.steel) // tip
  px(7.1, 4.6, 1.8, 0.5, C.bronze)
}
const scytheHead = (px, dot, S) => { // big curved scythe blade sweeping off the top
  for (let i = 0; i < 7; i++) { const y = 4.6 - i * 0.6, x = 8 + i * 0.9; px(x, y, 1.5, 0.9, C.steel); px(x, y + 0.6, 1.5, 0.35, C.steelD) }
  px(7.2, 4.6, 1.6, 0.5, C.bronze)
}
const pikeHead = (px, dot, S) => { // small narrow point atop a very long haft
  px(7.5, 1, 1, 3.4, C.steel); px(7.5, 1, 0.4, 3.4, C.steelL)
  px(7.6, 0.4, 0.8, 0.8, C.steel)
  px(7.2, 4.2, 1.6, 0.5, C.bronze)
}
/** A knotted wooden club with driven spikes (spiked club). */
const spikedClub = (S) => {
  const { img, px, dot } = mk(S)
  const rnd = mulberry32(4411)
  px(7.2, 4, 1.6, 11, C.wood) // fat club body, tapering handle
  px(6.7, 3.4, 2.6, 3.4, C.woodL) // bulbous head
  px(6.7, 3.4, 1, 3.4, shade(C.wood, 1.25))
  for (const [sx, sy] of [[6.2, 4], [9.2, 4.4], [6.4, 6], [9, 6.2], [7.8, 3]]) px(sx, sy, 0.8, 0.8, C.steelD) // iron spikes
  if (S >= 2) for (let i = 0; i < 6 * S; i++) dot(7.2 + rnd() * 1.6, 8 + rnd() * 6, C.woodD) // grain speckle
  return finish(img)
}
/** A flail: short haft, a chain, and a spiked ball. */
const flail = (S) => {
  const { img, px, dot } = mk(S)
  px(7.5, 8, 1, 7, C.woodD) // haft (lower)
  if (S >= 2) px(7.5, 8, 0.35, 7, C.woodL)
  for (let i = 0; i < 4; i++) dot(8 - i * 0.4, 7 - i * 1.1, C.iron) // chain links up-left
  px(4.4, 1.8, 3, 3, C.ironD) // spiked ball
  px(4.9, 2.3, 1.3, 1.3, C.iron)
  for (const [sx, sy] of [[3.5, 2.6], [7.1, 2.6], [4.2, 0.9], [6.4, 0.9], [4.2, 4.6], [6.4, 4.6]]) px(sx, sy, 0.8, 0.8, C.steelD)
  return finish(img)
}

export const textures = [
  // ── DEX blades (thin/curved, cool bright steel, gold guards) ──
  { name: 'item-foil', wrap: false, authored4x: true, draw: sword(10, 0.7, C.steelL, C.steelD, { guardHalf: 1.2, fuller: false }) },
  { name: 'item-rapier', wrap: false, authored4x: true, draw: sword(12, 0.8, C.steelL, C.steelD, { guardHalf: 2.4, guard: C.gold, fuller: false }) },
  { name: 'item-estoc', wrap: false, authored4x: true, draw: sword(12, 0.7, C.steel, C.steelDD, { guardHalf: 1.6, fuller: false }) },
  { name: 'item-sabre', wrap: false, authored4x: true, draw: curved(9, C.steelL, C.steelD, 1.6) },
  { name: 'item-scimitar', wrap: false, authored4x: true, draw: curved(10, C.steel, C.steelDD, 2.6, { guardHalf: 1.8 }) },
  // ── STRIKE swords (steel, straight; big ones wider) ──
  { name: 'item-broadsword', wrap: false, authored4x: true, draw: sword(9, 1.8, C.steel, C.steelD, { guardHalf: 2.4 }) },
  { name: 'item-bastard-sword', wrap: false, authored4x: true, draw: sword(11, 1.9, C.steel, C.steelD, { guardHalf: 2.6 }) },
  { name: 'item-claymore', wrap: false, authored4x: true, draw: sword(12, 2.2, C.steel, C.steelDD, { guardHalf: 3 }) },
  { name: 'item-zweihander', wrap: false, authored4x: true, draw: sword(13, 2.6, C.steel, C.steelDD, { guardHalf: 3.4 }) },
  { name: 'item-flamberge', wrap: false, authored4x: true, draw: wavy(12, C.steel, C.steelDD) },
  { name: 'item-runeblade', wrap: false, authored4x: true, draw: sword(13, 2.4, hex('#cfe0ff'), hex('#7d8fbf'), { guardHalf: 3, guard: C.gold, gem: true, runes: true }) },
  // ── BLUNT (hafted heads) ──
  { name: 'item-spiked-club', wrap: false, authored4x: true, draw: spikedClub },
  { name: 'item-flail', wrap: false, authored4x: true, draw: flail },
  { name: 'item-battle-mace', wrap: false, authored4x: true, draw: hafted(maceHead, { haftTop: 6 }) },
  { name: 'item-war-maul', wrap: false, authored4x: true, draw: hafted((px, dot, S) => hammerHead(px, dot, S, 1.1), { haftTop: 6 }) },
  { name: 'item-great-hammer', wrap: false, authored4x: true, draw: hafted((px, dot, S) => hammerHead(px, dot, S, 1.3), { haftTop: 6 }) },
  { name: 'item-titan-maul', wrap: false, authored4x: true, draw: hafted((px, dot, S) => hammerHead(px, dot, S, 1.55), { haftTop: 6.5 }) },
  // ── PIERCE polearms (long hafts) ──
  { name: 'item-spear', wrap: false, authored4x: true, draw: hafted(spearHead, { haftTop: 5 }) },
  { name: 'item-halberd', wrap: false, authored4x: true, draw: hafted(halberdHead, { haftTop: 5 }) },
  { name: 'item-glaive', wrap: false, authored4x: true, draw: hafted(glaiveHead, { haftTop: 5 }) },
  { name: 'item-war-scythe', wrap: false, authored4x: true, draw: hafted(scytheHead, { haftTop: 5 }) },
  { name: 'item-war-pike', wrap: false, authored4x: true, draw: hafted(pikeHead, { haftTop: 5 }) }
]
