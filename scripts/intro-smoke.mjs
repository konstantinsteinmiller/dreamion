/** Prologue-cinematic smoke: fresh profile → #/dreamis should auto-run the
 *  intro (sea → ship → Samson dialogue → sail-away → vista → dock + Carlson).
 *  Screenshots each phase + asserts the key beats from __town.introState(). */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/#/dreamis'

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const state = () => page.evaluate(() => window.__town ? window.__town.introState() : null)
const bodyText = () => page.evaluate(() => document.body.innerText)

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await sleep(5000) // world build + intro start (fade hold ~350ms)

const results = {}
results.introStarted = (await state())?.active === true
await page.screenshot({ path: join(OUT, 'intro-1-seawide.png') })

await sleep(5000) // into shot 2
await page.screenshot({ path: join(OUT, 'intro-2-approach.png') })
await sleep(4500) // shot 3 ends around 12.9s
await page.screenshot({ path: join(OUT, 'intro-3-deck.png') })
await sleep(1500)
results.dialogueOpened = (await bodyText()).includes('Samson')
await page.screenshot({ path: join(OUT, 'intro-4-dialogue.png') })

// hammer Space to advance the 14 scripted lines (double-tap per line:
// first press reveals the typewriter, second advances)
for (let i = 0; i < 40; i++) {
  await page.keyboard.press('Space')
  await sleep(320)
  const st = await state()
  if (st && st.bars) break // bars return = the dialogue is over, pull-out began
}
results.dialogueDone = (await state())?.bars === true
await sleep(2500) // mid pull-out / sail-away
await page.screenshot({ path: join(OUT, 'intro-5-sail.png') })
await sleep(4200) // into the vista cut
await page.screenshot({ path: join(OUT, 'intro-6-vista.png') })

// wait for the intro to finish + the dock fade-in + Carlson's greet
for (let i = 0; i < 30; i++) {
  const st = await state()
  if (st && !st.active) break
  await sleep(500)
}
results.introEnded = (await state())?.active === false
await sleep(2200)
const txt = await bodyText()
results.carlsonGreet = txt.includes('Carlson')
await page.screenshot({ path: join(OUT, 'intro-7-dock-carlson.png') })

// player position after landing
results.playerAtDock = await page.evaluate(() => {
  const p = window.__dreamEngine?.player
  return p ? { x: +p.x.toFixed(1), z: +p.z.toFixed(1), yaw: +p.yaw.toFixed(2) } : null
})

console.log(JSON.stringify(results, null, 2))
console.log('errors:', errors.length ? errors.slice(0, 8) : 'none')
await browser.close()
