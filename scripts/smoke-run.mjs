/**
 * Dev tool: headless real-browser smoke run of the Dreamion prototype.
 * Loads the dev server, waits for the first frames, walks/turns via
 * synthetic keyboard+engine input, and drops screenshots into the scratch
 * dir passed as argv[2]. Also captures console errors.
 */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:5173/'
const VIEWPORT = process.argv[4] === 'mobile'
  ? { width: 320, height: 658, isMobile: true, hasTouch: true }
  : { width: 1280, height: 720 }

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--disable-gpu-vsync', '--mute-audio']
})
const page = await browser.newPage()
await page.setViewport(VIEWPORT)
const errors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (err) => errors.push(String(err)))

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
// the splash backdrop clears at the latest via a 4s fallback timer
await new Promise((r) => setTimeout(r, 6500))
await page.screenshot({ path: join(OUT, 'shot-1-spawn.png') })

if (!VIEWPORT.isMobile) {
  const hudText = async () => page.evaluate(() => document.body.innerText)

  // walk straight north from spawn (0,14) over the plaza-path shard at (0,-3.5):
  // ~17.5 m at 4 m/s plus acceleration → hold W ~5 s, run the last bit with Shift
  await page.keyboard.down('KeyW')
  await new Promise((r) => setTimeout(r, 1600))
  await page.screenshot({ path: join(OUT, 'shot-2-walked.png') })
  await page.keyboard.down('ShiftLeft')
  await new Promise((r) => setTimeout(r, 2400))
  await page.keyboard.up('ShiftLeft')
  await page.keyboard.up('KeyW')
  await page.screenshot({ path: join(OUT, 'shot-3-north-end.png') })
  const afterWalk = await hudText()
  console.log('shard counter after walk:', /\((\d)\/6\)/.exec(afterWalk)?.[0] ?? 'not found')

  // jump + strafe
  await page.keyboard.down('KeyA')
  await page.keyboard.press('Space')
  await new Promise((r) => setTimeout(r, 900))
  await page.keyboard.up('KeyA')
  await page.screenshot({ path: join(OUT, 'shot-4-strafe.png') })

  // walk back south
  await page.keyboard.down('KeyS')
  await new Promise((r) => setTimeout(r, 1500))
  await page.keyboard.up('KeyS')
  await page.screenshot({ path: join(OUT, 'shot-5-back.png') })

  // persistence: the collected shard must survive a reload (dreamion_state)
  await page.reload({ waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 6500))
  const afterReload = await hudText()
  console.log('shard counter after reload:', /\((\d)\/6\)/.exec(afterReload)?.[0] ?? 'not found')
  await page.screenshot({ path: join(OUT, 'shot-6-reload.png') })
} else {
  await page.screenshot({ path: join(OUT, 'shot-mobile.png') })
}

console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
