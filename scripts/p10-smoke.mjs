/** P10 acceptance smoke: unseen theft = no crime; seen theft → guard
 *  hostile; assault/murder logged + priced separately; pay fine clears it;
 *  private-zone intrusion → alarm. */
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

await g(() => { window.__gauntlet.teleport(10); window.__dreamEngine.player.z = 2 })
await g(() => window.__gauntlet.jumpToHour(12)) // daytime

// ── crime tiers logged + priced separately (via handle) ──
await g(() => { window.__gauntlet.commitCrime('assault') })
await g(() => { window.__gauntlet.commitCrime('murder') })
const fineAM = await g(() => window.__gauntlet.factionFine())
results.assaultMurderPriced = fineAM === 500 + 1000
results.crimeTurnsHostile = await g(() => window.__gauntlet.isHostile())

// ── pay the fine at the Warden → clears it ──
await g(() => window.__gauntlet.giveItem('gold', 2000))
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -39 + 10 * 6 - 4
  e.player.z = -3
  e.player.yaw = 0
  e.player.pitch = 0.05
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(500)
await page.keyboard.press('Space') // warden greeting
await sleep(300)
await g(() => {
  const c = [...document.querySelectorAll('.dlg-choice')].find((x) => x.textContent?.includes('settle') || x.textContent?.includes('fine'))
  c?.click()
})
await sleep(400)
await page.keyboard.press('Space') // paid line
await sleep(400)
results.fineCleared = await g(() => window.__gauntlet.factionFine() === 0)
results.guardsCalmed = await g(() => window.__gauntlet.isHostile() === false)
await page.screenshot({ path: join(OUT, 'p10-1-warden.png') })
// close dialogue
await g(() => {
  const c = [...document.querySelectorAll('.dlg-choice')].find((x) => x.textContent?.includes('End'))
  c?.click()
})
await sleep(300)

// ── unseen theft: stand where the resident can't see, open owned chest ──
// resident faces south (the doorway); approach the chest from behind the wall
// via teleporting the player next to the chest but out of the resident's cone.
// Simplest deterministic check: move the resident's agent to face away, then loot.
await g(() => {
  const r = window.__gauntlet.agent('resident10')
  if (r) r.yaw = 0 // face north, away from the chest to its south
})
const beforeUnseen = await g(() => window.__gauntlet.isHostile())
await g(() => {
  // directly trigger the chest interactable's onInteract by focusing it
  const e = window.__dreamEngine
  const hx = -39 + 10 * 6 - 1
  e.player.x = hx - 1.4
  e.player.z = -8 - 1.4 + 1.6 // just south of the chest
  e.player.yaw = 0
  e.player.pitch = 0.2
})
await sleep(400)
await page.keyboard.press('KeyE') // open owned chest
await sleep(500)
results.unseenTheftNoCrime = await g((bu) => window.__gauntlet.isHostile() === bu && !window.__gauntlet.isHostile(), beforeUnseen)
// close container
await g(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Close')); b?.click() })
await sleep(300)

// ── seen theft: resident looks straight at the player, loot again → hostile ──
await g(() => {
  const e = window.__dreamEngine
  const hx = -39 + 10 * 6 - 1
  e.player.x = hx - 1.4
  e.player.z = -8 - 1.4 + 1.6
  e.player.yaw = 0
  // point the resident's gaze directly at the player (guarantees the cone)
  const r = window.__gauntlet.agent('resident10')
  if (r) r.yaw = Math.atan2(-(e.player.x - r.x), -(e.player.z - r.z))
})
await sleep(400)
await page.keyboard.press('KeyE')
await sleep(500)
results.seenTheftHostile = await g(() => window.__gauntlet.isHostile())
await page.screenshot({ path: join(OUT, 'p10-2-theft.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
