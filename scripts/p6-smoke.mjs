/** P6 acceptance smoke: dialogue box (important greeting, choices, branching
 *  quest turn-in with reward), EXIT ends it, SVM bark on weapon draw. */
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
const bodyText = () => g(() => document.body.innerText)
const clickText = (t) => g((txt) => {
  const b = [...document.querySelectorAll('button, .dlg-choice')].find((x) => x.textContent?.includes(txt))
  if (b) b.click()
  return !!b
}, t)

// ── walk up to Gwen (station 6, left NPC) and talk ──
await g(() => {
  const e = window.__dreamEngine
  window.__gauntlet.teleport(6)
  e.player.x = -39 + 6 * 6 - 1.6
  e.player.z = -3.4
  e.player.yaw = 0
  e.player.pitch = 0.05
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(500)
// important greeting auto-plays (letterbox with a line)
results.greetingPlays = (await bodyText()).includes('lost') || (await bodyText()).includes('new face')
await page.screenshot({ path: join(OUT, 'p6-1-greeting.png') })
// advance the greeting lines with Space
await page.keyboard.press('Space')
await sleep(250)
await page.keyboard.press('Space')
await sleep(400)
// now the choice menu shows the quest option + exit
const menuText = await bodyText()
results.choiceMenuShows = menuText.includes('help') || menuText.includes('troubled')
results.exitChoiceLast = menuText.includes('End conversation')
await page.screenshot({ path: join(OUT, 'p6-2-choices.png') })

// ── accept the quest ──
await clickText('help')
await sleep(300)
await page.keyboard.press('Space') // play quest lines
await sleep(250)
await page.keyboard.press('Space')
await sleep(400)
await clickText('find your ring')
await sleep(300)
await page.keyboard.press('Space')
await sleep(250)
await page.keyboard.press('Space')
await sleep(400)
results.questAccepted = await g(() => {
  const d = JSON.parse(localStorage.getItem('dreamion_state')).g2_dialogue
  return d?.flags?.gwen_quest_active === true
})

// give the bracelet (ringDex), reopen, turn in
await g(() => window.__gauntlet.giveItem('ringDex'))
const goldBefore = await g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory || []
  return inv.find((e) => e.id === 'gold')?.count || 0
})
const xpBefore = await g(() => window.__gauntlet.stats.value.xp)
// exit current conversation, reopen
await clickText('End conversation')
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(500)
await page.keyboard.press('Space') // clear any greeting
await sleep(250)
await page.keyboard.press('Space')
await sleep(400)
const turninShown = await clickText('found your ring')
results.turninAppears = turninShown
await sleep(300)
await page.keyboard.press('Space')
await sleep(250)
await page.keyboard.press('Space')
await sleep(400)
results.rewardGranted = await g((gb, xb) => {
  const state = JSON.parse(localStorage.getItem('dreamion_state'))
  const inv = state.g2_inventory || []
  const gold = inv.find((e) => e.id === 'gold')?.count || 0
  const hasRing = (inv.find((e) => e.id === 'ringDex')?.count || 0) === 0
  return gold === gb + 100 && window.__gauntlet.stats.value.xp >= xb + 150 && hasRing
}, goldBefore, xpBefore)

// EXIT ends the conversation
await clickText('End conversation')
await sleep(300)
results.dialogueClosed = !(await g(() => !!document.querySelector('.dlg-choice, .dlg-line')))

// ── SVM bark on weapon draw near the guard ──
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -39 + 6 * 6 + 3.4
  e.player.z = -5.0 // ~2.6 m from the guard at z −7.6
  e.player.yaw = 0
})
await sleep(300)
// draw a weapon (fist mode is fine — melee mode with no weapon)
await g(() => window.__gauntlet.combat().setMode('melee'))
await sleep(400)
results.barkOnDraw = (await bodyText()).includes('weapon away') || (await bodyText()).includes('Put that')
await page.screenshot({ path: join(OUT, 'p6-3-bark.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
