/** P12 acceptance smoke: fetch quest (dialogue starts it â†’ journal entry â†’
 *  turn-in reward), kill quest (slay wolves â†’ success â†’ reward at giver),
 *  journal opens with active/done tabs, chapter card + restock. */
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
const clickText = (t) => g((txt) => {
  const b = [...document.querySelectorAll('.dlg-choice, button')].find((x) => x.textContent?.includes(txt))
  if (b) b.click()
  return !!b
}, t)
const talkTo = async (dx) => {
  await g((offX) => {
    const e = window.__dreamEngine
    const x12 = -39 + 12 * 6
    e.player.x = x12 + offX
    e.player.z = -3.6
    e.player.yaw = 0
    e.player.pitch = 0.05
  }, dx)
  await sleep(300)
  await page.keyboard.press('KeyE')
  await sleep(500)
}
const gold = () => g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory || []
  return inv.find((e) => e.id === 'gold')?.count || 0
})

await g(() => window.__gauntlet.teleport(12))

// â”€â”€ Fetch quest: talk to Mara, accept, journal gets the topic â”€â”€
await talkTo(-1.5) // Mara
await page.keyboard.press('Space') // greeting
await sleep(300)
await clickText('troubles')
await sleep(300)
await page.keyboard.press('Space')
await sleep(200)
await page.keyboard.press('Space')
await sleep(300)
results.fetchQuestStarted = await g(() => window.__gauntlet.hasQuest('q_lostRing'))
await clickText('End conversation')
await sleep(300)

// journal shows it active
await g(() => window.__gauntlet.toggleJournal())
await sleep(300)
results.journalOpens = await g(() => !!document.querySelector('.jr-panel'))
results.questInActive = (await g(() => document.body.innerText)).includes('Lost Ring')
await page.screenshot({ path: join(OUT, 'p12-1-journal.png') })
await g(() => window.__gauntlet.toggleJournal())
await sleep(200)

// pick up the ring (spawned at station 12) and turn it in
await g(() => window.__gauntlet.giveItem('ringDex'))
const goldBeforeFetch = await gold()
await talkTo(-1.5)
await page.keyboard.press('Space')
await sleep(300)
await clickText('found your ring')
await sleep(300)
await page.keyboard.press('Space')
await sleep(200)
await page.keyboard.press('Space')
await sleep(300)
results.fetchQuestDone = await g(() => window.__gauntlet.questState('q_lostRing') === 'success')
results.fetchRewardPaid = (await gold()) >= goldBeforeFetch + 120
await clickText('End conversation')
await sleep(300)

// â”€â”€ Kill quest: talk to Bran, accept, slay wolves, collect reward â”€â”€
await talkTo(1.5) // Bran
await page.keyboard.press('Space')
await sleep(300)
await clickText('wolves')
await sleep(300)
await page.keyboard.press('Space')
await sleep(200)
await page.keyboard.press('Space')
await sleep(300)
results.killQuestStarted = await g(() => window.__gauntlet.hasQuest('q_wolfHunt'))
await clickText('End conversation')
await sleep(300)
// slay the hunt wolves
await g(() => window.__gauntlet.killHuntWolves())
await sleep(400)
results.killQuestSuccess = await g(() => window.__gauntlet.questState('q_wolfHunt') === 'success')
// collect the reward from Bran
const goldBeforeKill = await gold()
await talkTo(1.5)
await page.keyboard.press('Space')
await sleep(300)
await clickText('wolves are dead')
await sleep(300)
await page.keyboard.press('Space')
await sleep(200)
await page.keyboard.press('Space')
await sleep(300)
results.killRewardPaid = (await gold()) >= goldBeforeKill + 200
await clickText('End conversation')
await sleep(300)

// â”€â”€ Chapter card + restock â”€â”€
const chBefore = await g(() => window.__gauntlet.chapter())
await g(() => window.__gauntlet.advanceChapter())
await sleep(400)
results.chapterCardShows = await g(() => document.body.innerText.includes('Chapter'))
await page.screenshot({ path: join(OUT, 'p12-2-chapter.png') })
await g(() => window.__gauntlet.dismissChapterCard())
await sleep(200)
results.chapterAdvanced = await g((cb) => window.__gauntlet.chapter() === cb + 1, chBefore)

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
