/**
 * World texture generator. Each file in `scripts/textures/*.mjs` (except those
 * starting with `_`) exports `textures: [{ name, wrap, draw, authored4x }]`; this
 * runner writes the three LOD PNGs for every one into `public/images/dream/`.
 *
 *   node scripts/gen-textures.mjs        # all textures
 *   node scripts/gen-textures.mjs ore    # only files matching a substring
 *
 * This mirrors `gen-monsters.mjs`: the 4660-line `generate-dream-assets.mjs`
 * monolith still owns the ~149 legacy textures and is left untouched, but any
 * NEW texture belongs in its own plugin file here so parallel authoring never
 * causes a merge conflict.
 *
 * Per texture:
 *   • `wrap`       — true for a seamless tile (gets `finishTile` + a WRAPPING
 *                    Scale2x), false for a cutout icon.
 *   • `authored4x` — true to render the 4x LOD with a real `draw(4)` pass
 *                    instead of an EPX upscale of the 2x art.
 */
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { saveLod } from './lib/spritegen.mjs'

const dir = join(dirname(fileURLToPath(import.meta.url)), 'textures')
const filter = process.argv[2]
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))
  .filter((f) => !filter || f.includes(filter))
  .sort()

let total = 0
for (const f of files) {
  const mod = await import(pathToFileURL(join(dir, f)).href)
  const textures = mod.textures ?? mod.default?.textures ?? []
  if (!textures.length) { console.warn(`  (${f} exports no textures)`); continue }
  console.log(`${f}:`)
  for (const t of textures) { saveLod(t.name, t.wrap, t.draw, { authored4x: t.authored4x }); total++ }
}
console.log(`\n${total} texture(s) from ${files.length} file(s).`)
