// Scout stills for the town shots (composition check before recording).
import { launch, openScene, still } from './rig.mjs'
import path from 'path'
import fs from 'fs'

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'scout')
fs.mkdirSync(OUT, { recursive: true })

// yaw so the camera at (x,z) faces target (tx,tz): forward = (-sin yaw, -cos yaw)
const faceTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z))

const POSES = {
  // S2 market glide (start/end)
  's2a': { x: 0, y: 2.6, z: 22, yaw: 0, pitch: -0.03 },
  's2b': { x: 0, y: 2.6, z: 6, yaw: 0, pitch: -0.02 },
  // S3 fountain + herald
  's3a': { x: 6, y: 2.8, z: -17, yaw: faceTo(6, -17, 0, -24), pitch: -0.08 },
  's3b': { x: 1.5, y: 2.0, z: -27.5, yaw: faceTo(1.5, -27.5, -4.5, -23.5), pitch: 0 },
  // S4 castle approach (over the plateau stairs, deck y=6)
  's4a': { x: 38, y: 9, z: -36, yaw: -Math.PI / 2, pitch: -0.05 },
  's4b': { x: 58, y: 13, z: -44, yaw: faceTo(58, -44, 81, -48), pitch: -0.06 },
  // S5 west terrace villas
  's5a': { x: -70, y: 10, z: -36, yaw: Math.PI / 2, pitch: -0.06 },
  's5b': { x: -96, y: 8, z: -36, yaw: Math.PI / 2, pitch: -0.04 },
  // S6 guild exterior push-in
  's6a': { x: 14, y: 3.5, z: -28, yaw: 0, pitch: -0.03 },
  's6b': { x: 14, y: 2.3, z: -36.5, yaw: 0, pitch: 0 },
  // S7 guild interior
  's7a': { x: 14, y: 2.3, z: -39.5, yaw: 0, pitch: 0 },
  's7b': { x: 13.5, y: 2.2, z: -50, yaw: 0, pitch: 0 },
  's7c': { x: 13.5, y: 2.4, z: -53, yaw: faceTo(13.5, -53, 13.5, -56.6), pitch: 0 },
  // S8 mage tower rise
  's8a': { x: -28, y: 3, z: -45, yaw: 0, pitch: 0.1 },
  's8b': { x: -28, y: 9, z: -48, yaw: 0, pitch: 0.12 },
  // portal dive
  'pda': { x: 4, y: 2.6, z: -23.5, yaw: faceTo(4, -23.5, 14, -22), pitch: 0 },
  'pdb': { x: 12.5, y: 2.2, z: -22.2, yaw: faceTo(12.5, -22.2, 14, -22), pitch: 0 },
  // aerial establishing (post-title): high over market looking north at whole town
  'aer': { x: 0, y: 26, z: 34, yaw: 0, pitch: -0.35 }
}

const browser = await launch()
try {
  const page = await openScene(browser, 'http://localhost:2050/#/world')
  await page.evaluate(() => { window.__town?.freeze?.() })
  for (const [name, pose] of Object.entries(POSES)) {
    await still(page, pose, path.join(OUT, `town-${name}.png`))
    console.log('shot', name)
  }
  // dawn harbor (S1): set 6:20ish then re-shoot harbor poses
  await page.evaluate(() => { window.__town.setHour(6) })
  await new Promise((r) => setTimeout(r, 1200))
  await still(page, { x: 0, y: 10, z: 62, yaw: 0, pitch: -0.12 }, path.join(OUT, 'town-s1a.png'), { advanceS: 0.7 })
  await still(page, { x: 0, y: 3.5, z: 44, yaw: 0, pitch: 0 }, path.join(OUT, 'town-s1b.png'))
  console.log('TOWN SCOUT OK')
} finally {
  await browser.close()
}
