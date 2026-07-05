/** Dev tool: render a JS-heavy share page in headless Chrome and dump its
 *  visible text (used for the Gothic 2 GDD Gemini share link). */
import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'

const URL = process.argv[2]
const OUT = process.argv[3]

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new'
})
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 2000 })
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 })
await new Promise((r) => setTimeout(r, 6000))
// expand any collapsed content by scrolling through the page
await page.evaluate(async () => {
  for (let i = 0; i < 30; i++) {
    window.scrollBy(0, 1500)
    await new Promise((r) => setTimeout(r, 120))
  }
})
await new Promise((r) => setTimeout(r, 1500))
const text = await page.evaluate(() => document.body.innerText)
writeFileSync(OUT, text, 'utf8')
console.log('chars:', text.length)
await browser.close()
