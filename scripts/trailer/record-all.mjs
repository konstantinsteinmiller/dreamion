// Record all trailer shots. Usage: node record-all.mjs [town|dawn|dungeon|cyclops]
import { launch, openScene, recordShot } from './rig.mjs'
import path from 'path'
import fs from 'fs'

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const OUT = path.join(ROOT, 'frames')
fs.mkdirSync(OUT, { recursive: true })

const faceTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z))
const GOD = `(() => { const iv = setInterval(() => { if (window.__dungeon?.god) { try { window.__dungeon.god(true) } catch {} clearInterval(iv) } }, 60) })()`
const FREEZE = `window.__town && window.__town.freeze && window.__town.freeze()`

// ── TOWN (day, 8am frozen) ────────────────────────────────────────────────
const TOWN = [
  { name: 't2-aerial-market', durS: 6.5, prep: FREEZE, keys: [
    { t: 0, x: 0, y: 27, z: 36, yaw: 0, pitch: -0.38 },
    { t: 0.45, x: 0, y: 12, z: 25, yaw: 0, pitch: -0.16 },
    { t: 1, x: 0, y: 2.7, z: 14, yaw: 0, pitch: -0.02 }
  ] },
  { name: 't3-market-glide', durS: 4.2, keys: [
    { t: 0, x: 0, y: 2.6, z: 11, yaw: 0, pitch: -0.02 },
    { t: 1, x: 0, y: 2.6, z: -2, yaw: 0, pitch: -0.02 }
  ] },
  { name: 't4-fountain-herald', durS: 4.6, keys: [
    { t: 0, x: 6.5, y: 2.9, z: -16.5, yaw: faceTo(6.5, -16.5, 0, -24), pitch: -0.09 },
    { t: 0.55, x: 3, y: 2.4, z: -21.5, yaw: faceTo(3, -21.5, -2, -24.5), pitch: -0.03 },
    { t: 1, x: -0.5, y: 2.3, z: -28.5, yaw: faceTo(-0.5, -28.5, -4.5, -23.5), pitch: 0 }
  ] },
  { name: 't5-castle-arc', durS: 6.2, keys: [
    { t: 0, x: 30, y: 12, z: -10, yaw: faceTo(30, -10, 81, -48), pitch: -0.1 },
    { t: 0.5, x: 40, y: 15, z: -20, yaw: faceTo(40, -20, 81, -48), pitch: -0.11 },
    { t: 1, x: 50, y: 18, z: -34, yaw: faceTo(50, -34, 81, -48), pitch: -0.12 }
  ] },
  { name: 't6-west-terrace', durS: 4.6, keys: [
    { t: 0, x: -72, y: 9.5, z: -36, yaw: Math.PI / 2, pitch: -0.05 },
    { t: 1, x: -87, y: 7.5, z: -36, yaw: Math.PI / 2, pitch: -0.05 }
  ] },
  { name: 't7-guild-flythrough', durS: 6.8, keys: [
    { t: 0, x: 14, y: 4.2, z: -26, yaw: 0, pitch: -0.06 },
    { t: 0.3, x: 14, y: 2.4, z: -35, yaw: 0, pitch: 0 },
    { t: 0.55, x: 14, y: 2.4, z: -43, yaw: 0, pitch: 0 },
    { t: 0.8, x: 13.6, y: 2.3, z: -49, yaw: 0, pitch: 0 },
    { t: 1, x: 13.5, y: 2.4, z: -53.2, yaw: faceTo(13.5, -53.2, 13.5, -56.6), pitch: 0 }
  ] },
  { name: 't8-portal-dive', durS: 3.6, ease: 'accel', keys: [
    { t: 0, x: 14, y: 2.5, z: -13.5, yaw: 0, pitch: 0 },
    { t: 1, x: 14, y: 2.1, z: -21.7, yaw: 0, pitch: 0 }
  ] }
]

// ── DAWN (harbor + title backdrop) ────────────────────────────────────────
const DAWN = [
  { name: 't1-harbor-dawn', durS: 5.5, keys: [
    { t: 0, x: 0, y: 11, z: 63, yaw: 0, pitch: -0.13 },
    { t: 1, x: 0, y: 3.6, z: 45, yaw: 0, pitch: -0.01 }
  ] }
]

// ── DUNGEON floors 1..11 (3.4s each) ──────────────────────────────────────
const DUNGEON = {
  1: { name: 'f01-cave', durS: 3.4, keys: [
    { t: 0, x: 0, y: 3.4, z: 6, yaw: 0, pitch: -0.02 },
    { t: 1, x: 0, y: 3.6, z: -24, yaw: 0, pitch: -0.02 }
  ] },
  2: { name: 'f02-mountain', durS: 3.4, keys: [
    { t: 0, x: -27, y: 5.5, z: 1, yaw: 0, pitch: -0.04 },
    { t: 1, x: -27, y: 6.5, z: -38, yaw: 0, pitch: -0.05 }
  ] },
  3: { name: 'f03-forest', durS: 3.4, keys: [
    { t: 0, x: -2, y: 3.6, z: 4, yaw: 0, pitch: -0.03 },
    { t: 1, x: -2, y: 4.2, z: -32, yaw: 0, pitch: -0.04 }
  ] },
  4: { name: 'f04-crypt', durS: 3.4, keys: [
    { t: 0, x: 5, y: 3, z: -11.5, yaw: 0, pitch: -0.02 },
    { t: 1, x: 5, y: 3.1, z: -34, yaw: 0, pitch: -0.02 }
  ] },
  5: { name: 'f05-depths', durS: 3.4, keys: [
    { t: 0, x: -13, y: 3, z: -5.5, yaw: 0, pitch: -0.02 },
    { t: 1, x: -13, y: 3.2, z: -40, yaw: 0, pitch: -0.02 }
  ] },
  6: { name: 'f06-fungal', durS: 3.4, keys: [
    { t: 0, x: -29, y: 3, z: -61, yaw: -Math.PI / 2, pitch: -0.02 },
    { t: 1, x: 22, y: 3.2, z: -61, yaw: -Math.PI / 2, pitch: -0.02 }
  ] },
  7: { name: 'f07-volcano', durS: 3.4, keys: [
    { t: 0, x: 0, y: 4, z: -4, yaw: 0, pitch: -0.04 },
    { t: 0.5, x: -6, y: 6, z: -22, yaw: 0.35, pitch: -0.1 },
    { t: 1, x: -12, y: 9, z: -40, yaw: 0.5, pitch: -0.14 }
  ] },
  8: { name: 'f08-glacier', durS: 3.4, keys: [
    { t: 0, x: 4, y: 5, z: 0, yaw: 0, pitch: -0.05 },
    { t: 1, x: -6, y: 6, z: -34, yaw: 0.2, pitch: -0.07 }
  ] },
  9: { name: 'f09-swamp', durS: 3.4, keys: [
    { t: 0, x: 0, y: 4.5, z: 0, yaw: 0, pitch: -0.05 },
    { t: 1, x: -4, y: 5, z: -34, yaw: 0.15, pitch: -0.06 }
  ] },
  10: { name: 'f10-highlands', durS: 3.4, keys: [
    { t: 0, x: -4, y: 4.5, z: 2, yaw: 0, pitch: -0.04 },
    { t: 1, x: -2, y: 5, z: -32, yaw: 0.1, pitch: -0.04 }
  ] },
  11: { name: 'f11-bloom', durS: 3.4, keys: [
    { t: 0, x: 0, y: 2.7, z: -12, yaw: 0, pitch: 0.02 },
    { t: 1, x: -2.5, y: 3.4, z: -29, yaw: 0.12, pitch: 0.05 }
  ] }
}

// ── CYCLOPS (floor 10) ────────────────────────────────────────────────────
// Take A: enter arena → trigger → vault + landing (46fps for mild slo-mo)
// Take B: retreat west while he advances: club slams + (far) boulder rage
// Take C: low hero angle, camera close, looking up
const CYCLOPS = {
  A: { name: 'cy-a-vault', durS: 6.0, fps: 45, prerollS: 0.1, keys: [
    { t: 0, x: -3, y: 3.2, z: -57, yaw: faceTo(-3, -57, 12, -60), pitch: 0.02 },
    { t: 1, x: -5.5, y: 2.8, z: -59.5, yaw: faceTo(-5.5, -59.5, 6, -60), pitch: 0.05 }
  ] },
  B: { name: 'cy-b-advance', durS: 6.5, prerollS: 6, keys: [
    { t: 0, x: -1, y: 2.4, z: -60, yaw: -Math.PI / 2 + 0.05, pitch: 0.06 },
    { t: 1, x: -12.5, y: 2.9, z: -59, yaw: -Math.PI / 2, pitch: 0.04 }
  ] },
  C: { name: 'cy-c-low', durS: 4.5, prerollS: 9, keys: [
    { t: 0, x: 2, y: 1.7, z: -63.5, yaw: faceTo(2, -63.5, 4, -60), pitch: 0.3 },
    { t: 1, x: 6.5, y: 1.7, z: -63.5, yaw: faceTo(6.5, -63.5, 4.5, -60), pitch: 0.34 }
  ] }
}

const group = process.argv[2] || 'town'
const browser = await launch()
try {
  if (group === 'town') {
    const page = await openScene(browser, 'http://localhost:2050/#/world')
    await page.evaluate(FREEZE)
    for (const shot of TOWN) await recordShot(page, shot, OUT)
  } else if (group === 'dawn') {
    const page = await openScene(browser, 'http://localhost:2050/#/world')
    await page.evaluate(`window.__town && window.__town.setHour(6)`)
    await new Promise((r) => setTimeout(r, 1500))
    for (const shot of DAWN) await recordShot(page, shot, OUT)
  } else if (group === 'dungeon') {
    for (const [floor, shot] of Object.entries(DUNGEON)) {
      const page = await openScene(browser, `http://localhost:2050/#/dungeon?f=${floor}`, { settleMs: 5500, extraInit: GOD })
      await recordShot(page, shot, OUT)
      await page.close()
    }
  } else if (group === 'cyclops') {
    for (const key of Object.keys(CYCLOPS)) {
      const shot = CYCLOPS[key]
      // fresh page per take → boss resets; entering the arena rect triggers him
      const page = await openScene(browser, `http://localhost:2050/#/dungeon?f=10&t=${key}`, { settleMs: 5500, extraInit: GOD })
      await recordShot(page, shot, OUT)
      await page.close()
    }
  }
  console.log('RECORD DONE:', group)
} finally {
  await browser.close()
}
