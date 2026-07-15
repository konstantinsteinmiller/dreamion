/**
 * Monster sprite generator. Each file in `scripts/monsters/*.mjs` (except those
 * starting with `_`) exports `sprites: [{ name, draw }]`; this runner writes the
 * three LOD PNGs for every one into `public/images/dream/`.
 *
 *   node scripts/gen-monsters.mjs         # all monsters
 *   node scripts/gen-monsters.mjs icewolf # only files matching a substring
 */
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { saveSprite } from './lib/spritegen.mjs'

const dir = join(dirname(fileURLToPath(import.meta.url)), 'monsters')
const filter = process.argv[2]
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
  .filter((f) => !filter || f.includes(filter))
  .sort()

let total = 0
for (const f of files) {
  const mod = await import(pathToFileURL(join(dir, f)).href)
  const sprites = mod.sprites ?? mod.default?.sprites ?? []
  if (!sprites.length) { console.warn(`  (${f} exports no sprites)`); continue }
  console.log(`${f}:`)
  for (const s of sprites) { saveSprite(s.name, s.draw); total++ }
}
console.log(`\n${total} monster sprite(s) from ${files.length} file(s).`)
