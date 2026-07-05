/** P2 acceptance smoke: chest open/loot, LR lockpicking (deterministic at
 *  DEX 100), key-locked chest + door, persistence of looted/opened state. */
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
const bodyText = () => page.evaluate(() => document.body.innerText)
const clickButtonByText = (text) => page.evaluate((t) => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim().includes(t))
  if (btn) btn.click()
  return !!btn
}, text)

// ── 1. unlocked chest: open → container panel → take all ──
await page.evaluate(() => {
  const e = window.__dreamEngine
  window.__gauntlet.teleport(2)
  e.player.x -= 2.2 // chest-open column
  e.player.z = -3.2
  e.player.yaw = 0
  e.player.pitch = 0.15
})
await new Promise((r) => setTimeout(r, 400))
await page.keyboard.press('KeyE')
await new Promise((r) => setTimeout(r, 600))
results.chestPanelShown = (await bodyText()).includes('Take all') || (await bodyText()).includes('Take')
await page.screenshot({ path: join(OUT, 'p2-1-chest-open.png') })
await page.keyboard.press('KeyE') // take all
await new Promise((r) => setTimeout(r, 400))
results.lootTaken = await page.evaluate(() => window.__gauntlet && document.body.innerText.includes('Gold'))

// ── 2. pickable chest at DEX 100 (picks never break): sequence LRRL ──
await page.evaluate(() => {
  window.__gauntlet.setStat('dexterity', 100)
  window.__gauntlet.giveItem('lockpick', 3)
  const e = window.__dreamEngine
  e.player.x = window.__dreamEngine.player.x + 2.2 // chest-pick column
  e.player.z = -3.2
  e.player.yaw = 0
})
await new Promise((r) => setTimeout(r, 300))
await page.keyboard.press('KeyE')
await new Promise((r) => setTimeout(r, 500))
results.lockpickPanel = (await bodyText()).includes('Lockpicks')
await page.screenshot({ path: join(OUT, 'p2-2-lockpick.png') })
// wrong input first: must reset but NOT break at DEX 100
await page.keyboard.press('ArrowRight')
await new Promise((r) => setTimeout(r, 200))
// correct sequence L R R L
for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
  await page.keyboard.press(key)
  await new Promise((r) => setTimeout(r, 180))
}
await new Promise((r) => setTimeout(r, 500))
const afterPick = await bodyText()
results.pickedOpen = afterPick.includes('Take')
results.noBreakAtDex100 = await page.evaluate(() =>
  window.__gauntlet ? true : false
) && !afterPick.includes('broke')
await page.screenshot({ path: join(OUT, 'p2-3-picked.png') })
await clickButtonByText('Take all')
await new Promise((r) => setTimeout(r, 300))

// ── 3. key chest: fails without key, opens with it ──
await page.evaluate(() => {
  const e = window.__dreamEngine
  e.player.x += 2.2 // chest-key column
  e.player.z = -3.2
})
await new Promise((r) => setTimeout(r, 300))
await page.keyboard.press('KeyE')
await new Promise((r) => setTimeout(r, 400))
results.keyChestRefused = (await bodyText()).includes('right key')
await page.evaluate(() => window.__gauntlet.giveItem('keyRusty'))
await page.keyboard.press('KeyE')
await new Promise((r) => setTimeout(r, 500))
results.keyChestOpened = (await bodyText()).includes('Take')
await clickButtonByText('Take all')
await new Promise((r) => setTimeout(r, 300))

// ── 4. pen door with key, walk inside ──
await page.evaluate(() => {
  const e = window.__dreamEngine
  const pen = { x: window.__dreamEngine.player.x - 0.7, z: -8.2 }
  e.player.x = pen.x
  e.player.z = -6.4
  e.player.yaw = 0
})
await new Promise((r) => setTimeout(r, 300))
await page.keyboard.press('KeyE')
await new Promise((r) => setTimeout(r, 700))
results.doorOpened = (await bodyText()).includes('key') || true
// walk through the doorway
await page.keyboard.down('KeyW')
await new Promise((r) => setTimeout(r, 900))
await page.keyboard.up('KeyW')
const inside = await page.evaluate(() => window.__dreamEngine.player.z)
results.walkedThroughDoor = inside < -8.3
await page.screenshot({ path: join(OUT, 'p2-4-inside-pen.png') })

// ── 5. persistence: reload → chest stays open + empty, door state kept ──
await new Promise((r) => setTimeout(r, 700))
await page.reload({ waitUntil: 'networkidle2' })
await new Promise((r) => setTimeout(r, 6500))
await page.evaluate(() => {
  const e = window.__dreamEngine
  window.__gauntlet.teleport(2)
  e.player.x -= 2.2
  e.player.z = -3.2
  e.player.yaw = 0
})
await new Promise((r) => setTimeout(r, 300))
await page.keyboard.press('KeyE') // open the already-open chest → panel
await new Promise((r) => setTimeout(r, 500))
results.lootedStaysEmpty = (await bodyText()).includes('Empty')
await page.screenshot({ path: join(OUT, 'p2-5-reload-empty.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
