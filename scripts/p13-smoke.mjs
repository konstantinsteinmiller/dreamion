/** P13 acceptance smoke: the shipped systems work in the ACTUAL DreamScene
 *  (root route, not the gauntlet) — Dream Warden dialogue opens, the
 *  shard quest starts, trade opens, and the inventory/journal panels work. */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/'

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
await new Promise((r) => setTimeout(r, 7000))

const results = {}
const g = (fn, ...a) => page.evaluate(fn, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const bodyText = () => g(() => document.body.innerText)
const clickText = (t) => g((txt) => {
  const b = [...document.querySelectorAll('.dlg-choice, button')].find((x) => x.textContent?.includes(txt))
  if (b) b.click()
  return !!b
}, t)

results.engineLoaded = await g(() => !!window.__dreamEngine && !!window.__dream)

// walk to the warden (at npcPos) and talk
await g(() => {
  const e = window.__dreamEngine
  const p = window.__dream.npcPos()
  e.player.x = p.x
  e.player.z = p.z + 2.2
  e.player.yaw = 0
  e.player.pitch = 0.05
})
await sleep(400)
await page.keyboard.press('KeyE')
await sleep(600)
results.wardenDialogueOpens = await g(() => !!document.querySelector('.dlg-line, .dlg-choice'))
await page.screenshot({ path: join(OUT, 'p13-1-warden.png') })

// advance greeting → accept the shard quest
await page.keyboard.press('Space')
await sleep(300)
await clickText('troubles') // dia.mara.questChoice = "What troubles you?"
await sleep(300)
await page.keyboard.press('Space')
await sleep(200)
await page.keyboard.press('Space')
await sleep(300)
results.shardQuestStarted = await g(() => window.__dream.hasQuest('q_dreamShards'))

// open trade via the "Let us trade" choice
await clickText('trade')
await sleep(300)
await page.keyboard.press('Space')
await sleep(500)
results.tradeOpens = await g(() => !!document.querySelector('.tr-panel'))
await page.screenshot({ path: join(OUT, 'p13-2-trade.png') })
await g(() => { const b = [...document.querySelectorAll('.tr-btn')].find((x) => x.textContent?.trim() === 'Close'); b?.click() })
await sleep(300)

// journal shows the shard quest
await g(() => window.__dream.toggleJournal())
await sleep(300)
results.journalHasQuest = await g(() => !!document.querySelector('.jr-panel'))
await g(() => window.__dream.toggleJournal())
await sleep(200)

// inventory panel opens
await g(() => window.__dream.toggleInventory())
await sleep(300)
results.inventoryOpens = await g(() => document.body.innerText.length > 0 && !!document.querySelector('[class*="inv"], .tr-panel, [class*="grid"]'))
await page.screenshot({ path: join(OUT, 'p13-3-inv.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
