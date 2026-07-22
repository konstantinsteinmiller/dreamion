// Shared cinematic-capture rig for the Dreamion trailer.
// Virtual-time trick: patch rAF + performance.now BEFORE page scripts run, then
// step the engine frame-by-frame (dt = 1/fps) and screenshot each frame — the
// output is perfectly smooth regardless of real capture speed.
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'

const require = createRequire('C:/Users/konst/Documents/__p/dreamion/package.json')
const puppeteer = require('puppeteer-core')

export const OUT_ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))

const VT_PATCH = `(() => {
  const realRaf = window.requestAnimationFrame.bind(window)
  const realNow = performance.now.bind(performance)
  const vt = { manual: false, now: 0, q: new Map(), id: 1e6 }
  window.__vt = vt
  window.requestAnimationFrame = (cb) => {
    if (!vt.manual) return realRaf(cb)
    const id = vt.id++; vt.q.set(id, cb); return id
  }
  window.cancelAnimationFrame = (id) => { vt.q.delete(id) }
  performance.now = () => (vt.manual ? vt.now : realNow())
  window.__vtStart = () => { if (!vt.manual) { vt.now = realNow(); vt.manual = true } }
  window.__vtStep = (dtMs) => {
    vt.now += dtMs
    const cbs = [...vt.q.values()]; vt.q.clear()
    for (const cb of cbs) { try { cb(vt.now) } catch (e) { console.error('vt cb', e) } }
  }
})()`

// Find the engine: WorldScene exposes window.__dreamEngine; otherwise walk the
// Vue tree up from the canvas until a setupState with engine+world appears.
const FIND_ENGINE = `window.__findEngine = () => {
  if (window.__dreamEngine?.player) return window.__dreamEngine
  const canvas = document.querySelector('canvas')
  if (!canvas) return null
  let c = canvas.__vueParentComponent
  while (c) {
    const s = c.setupState
    if (s && s.engine && s.engine.player) return s.engine
    c = c.parent
  }
  return null
}`

// Cinematic mode: freeze player physics, expose __setCam. Camera eye sits at
// player.y + EYE_HEIGHT (1.62) — __setCam takes CAMERA-space y and subtracts it.
const CINE = `window.__cine = () => {
  const e = window.__findEngine()
  if (!e) return false
  window.__eng = e
  e.player.update = () => {}
  e.player.bobOffset = 0
  e.setPaused(false)
  if (e.isThirdPerson && e.isThirdPerson()) e.toggleCamera()
  window.__setCam = (p) => {
    e.player.x = p.x; e.player.y = p.y - 1.62; e.player.z = p.z
    e.player.yaw = p.yaw; e.player.pitch = p.pitch
    e.player.bobOffset = 0
  }
  return true
}`

const HIDE_HUD = `window.__hideHud = () => {
  let biggest = null, area = 0
  for (const c of document.querySelectorAll('canvas')) {
    const a = (c.width || 0) * (c.height || 0)
    if (a > area) { area = a; biggest = c }
  }
  if (biggest) biggest.setAttribute('data-cine', '1')
  let st = document.getElementById('__cinecss')
  if (!st) { st = document.createElement('style'); st.id = '__cinecss'; document.head.appendChild(st) }
  st.textContent = 'body *:not([data-cine]){visibility:hidden!important} [data-cine]{visibility:visible!important}'
}`

export async function launch({ width = 1920, height = 1080 } = {}) {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: [
      `--window-size=${width},${height + 100}`,
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
      '--hide-scrollbars', '--mute-audio', '--disable-gpu-vsync'
    ]
  })
  return browser
}

export async function openScene(browser, url, { width = 1920, height = 1080, settleMs = 9000, extraInit = '' } = {}) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1 })
  await page.evaluateOnNewDocument(VT_PATCH)
  if (extraInit) await page.evaluateOnNewDocument(extraInit)
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 200)))
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction(() => {
    const c = document.querySelector('canvas')
    if (!c) return false
    if (window.__dreamEngine?.player) return true
    let v = c.__vueParentComponent
    while (v) { if (v.setupState?.engine?.player) return true; v = v.parent }
    return false
  }, { timeout: 60000, polling: 250 })
  await new Promise((r) => setTimeout(r, settleMs)) // placements + NPC mount
  await page.evaluate(FIND_ENGINE)
  await page.evaluate(HIDE_HUD)
  await page.evaluate(CINE)
  const ok = await page.evaluate(() => window.__cine())
  if (!ok) throw new Error('engine not found for cinematic mode')
  await page.evaluate(() => window.__hideHud())
  return page
}

// ── camera paths ──────────────────────────────────────────────────────────
// Catmull-Rom per channel over keyframes [{t, x, y, z, yaw, pitch}], t in 0..1
// of the shot; global smoothstep ease optional per shot.
function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u, u3 = u2 * u
  return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
}

export function samplePath(keys, t) {
  const n = keys.length
  if (n === 1) return { ...keys[0] }
  let i = 0
  while (i < n - 2 && t > keys[i + 1].t) i++
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)]
  const span = Math.max(1e-6, k2.t - k1.t)
  const u = Math.min(1, Math.max(0, (t - k1.t) / span))
  const out = {}
  for (const ch of ['x', 'y', 'z', 'yaw', 'pitch']) {
    out[ch] = catmull(k0[ch], k1[ch], k2[ch], k3[ch], u)
  }
  return out
}

export const smoothstep = (t) => t * t * (3 - 2 * t)
// gentler ease that keeps mid-shot speed up (for flythroughs)
export const easeMild = (t) => t + (smoothstep(t) - t) * 0.55

// ── shot recorder ─────────────────────────────────────────────────────────
export async function recordShot(page, shot, outDir) {
  const { name, keys, durS, fps = 30, ease = 'mild', prerollS = 0.5 } = shot
  const dir = path.join(outDir, name)
  fs.mkdirSync(dir, { recursive: true })
  const easeFn = ease === 'none' ? (t) => t : ease === 'smooth' ? smoothstep : ease === 'accel' ? (t) => t * t : easeMild

  if (shot.prep) await page.evaluate(shot.prep)
  await page.evaluate(() => window.__hideHud())
  await page.evaluate((p) => window.__setCam(p), samplePath(keys, 0))
  await page.evaluate(() => window.__vtStart())
  // preroll: let sprites/aggro/vfx settle at the start pose (frames discarded)
  const preN = Math.round(prerollS * fps)
  for (let f = 0; f < preN; f++) {
    if (shot.perFrame) await page.evaluate(shot.perFrame)
    await page.evaluate((dt) => window.__vtStep(dt), 1000 / fps)
  }
  const frames = Math.round(durS * fps)
  const t0 = Date.now()
  for (let f = 0; f < frames; f++) {
    const t = easeFn(f / Math.max(1, frames - 1))
    await page.evaluate((p) => window.__setCam(p), samplePath(keys, t))
    if (shot.perFrame) await page.evaluate(shot.perFrame)
    await page.evaluate((dt) => window.__vtStep(dt), 1000 / fps)
    const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true })
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(4, '0')}.png`), buf)
    if (f % 30 === 0) console.log(`  [${name}] ${f}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)}s)`)
  }
  console.log(`  [${name}] DONE ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  return dir
}

// still capture for composition scouting
export async function still(page, pose, file, { advanceS = 0.2 } = {}) {
  await page.evaluate((p) => window.__setCam(p), pose)
  await page.evaluate(() => window.__vtStart())
  const steps = Math.round(advanceS * 30)
  for (let i = 0; i < steps; i++) await page.evaluate((dt) => window.__vtStep(dt), 1000 / 30)
  const buf = await page.screenshot({ type: 'png' })
  fs.writeFileSync(file, buf)
}
