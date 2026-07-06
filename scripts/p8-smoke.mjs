/** P8 acceptance smoke: villagers migrate bed→cauldron→bench by the clock
 *  and claim distinct freepoints; sneak shrinks NPC detection; the
 *  territorial beast warns then attacks if the player keeps closing. */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/#/gauntlet'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--mute-audio']
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 720 })
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 6500))

const results = {}
const g = (fn, ...a) => page.evaluate(fn, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// let agents settle (walk to their freepoint) after an hour change
const settle = () => sleep(4000)

await g(() => { window.__gauntlet.teleport(8); window.__dreamEngine.player.z = 3 })

// ── routine: set night → both villagers head to the bed area (x8-3) ──
await g(() => window.__gauntlet.jumpToHour(3))
await settle()
const nightPos = await g(() => {
  const a0 = window.__gauntlet.agent('villager-0')
  const a1 = window.__gauntlet.agent('villager-1')
  return { a0: { x: a0.x, z: a0.z, st: a0.currentStateId, anim: a0.anim }, a1: { x: a1.x, z: a1.z, st: a1.currentStateId } }
})
const x8 = -39 + 8 * 6
results.villagersSleepAtNight = nightPos.a0.st === 'ZS_Sleep' && Math.abs(nightPos.a0.x - (x8 - 3)) < 2.5
results.distinctSleepSpots = Math.hypot(nightPos.a0.x - nightPos.a1.x, nightPos.a0.z - nightPos.a1.z) > 0.3
await page.screenshot({ path: join(OUT, 'p8-1-night.png') })

// ── morning → cauldron (cook) ──
await g(() => window.__gauntlet.jumpToHour(8))
await settle()
const cookPos = await g(() => {
  const a0 = window.__gauntlet.agent('villager-0')
  return { x: a0.x, z: a0.z, st: a0.currentStateId }
})
results.villagersCookMorning = cookPos.st === 'ZS_Cook' && Math.abs(cookPos.x - x8) < 2.5

// ── afternoon → bench (sit) ──
await g(() => window.__gauntlet.jumpToHour(14))
await settle()
const benchPos = await g(() => {
  const a0 = window.__gauntlet.agent('villager-0')
  return { x: a0.x, st: a0.currentStateId }
})
results.villagersSitAfternoon = benchPos.st === 'ZS_SitAround' && Math.abs(benchPos.x - (x8 + 3)) < 2.5
await page.screenshot({ path: join(OUT, 'p8-2-bench.png') })

// ── sneak shrinks detection: stand at the sight edge, compare beast state ──
// place player just outside the beast's daylight sight (7 m) then step in
await g(() => window.__gauntlet.jumpToHour(14))
await g(() => window.__gauntlet.setSneaking(false))
await g(() => {
  const e = window.__dreamEngine
  const beast = window.__gauntlet.agent('beast')
  // 6 m from the beast (inside 7 m sight)
  e.player.x = beast.x
  e.player.z = beast.z + 6
})
await sleep(900) // > perception interval
results.beastWarnsWhenSeen = await g(() => window.__gauntlet.beastState() === 'warn')
await page.screenshot({ path: join(OUT, 'p8-3-warn.png') })

// reset by walking far away
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -39 + 8 * 6
  e.player.z = 5
})
await sleep(1500)
results.beastCalmsWhenGone = await g(() => window.__gauntlet.beastState() === 'idle')

// sneak: same 6 m distance, sneaking halves sight to 3.5 m → no warn
await g(() => window.__gauntlet.setSneaking(true))
await g(() => {
  const e = window.__dreamEngine
  const beast = window.__gauntlet.agent('beast')
  e.player.x = beast.x
  e.player.z = beast.z + 5 // 5 m: outside 3.5 m sneak-sight, inside 7 m normal
})
await sleep(1000)
results.sneakAvoidsDetection = await g(() => window.__gauntlet.beastState() === 'idle')

// ── territorial escalation: keep closing → beast attacks ──
await g(() => window.__gauntlet.setSneaking(false))
await g(() => {
  const e = window.__dreamEngine
  const beast = window.__gauntlet.agent('beast')
  e.player.x = beast.x
  e.player.z = beast.z + 5
})
await sleep(700) // trigger warn
// stay close for > 3.5 s
await g(() => {
  const e = window.__dreamEngine
  const beast = window.__gauntlet.agent('beast')
  e.player.x = beast.x
  e.player.z = beast.z + 4
})
await sleep(4500)
results.beastAttacksIfPersist = await g(() => window.__gauntlet.beastState() === 'attack')
await page.screenshot({ path: join(OUT, 'p8-4-attack.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
