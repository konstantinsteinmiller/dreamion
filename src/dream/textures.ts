import * as THREE from 'three'
import { prependBaseUrl } from '@/utils/function'

/**
 * Pixel-art texture loading for the "3D in 2D" renderer.
 *
 * Filtering strategy (anti-motion-sickness):
 *   • magFilter = Nearest — pixels stay hard and chunky whenever a texture
 *     is MAGNIFIED (close-up), which is the pixel-art look.
 *   • minFilter = NearestMipmapLinear — when a surface is MINIFIED (far away
 *     / glancing angle), plain no-mip Nearest samples the FULL-res texture
 *     far past Nyquist, so 1px seams re-alias every frame and the pattern
 *     "crawls" with camera rotation (moiré → motion sickness). Picking the
 *     resolution-matched MIP level kills the crawl; sampling NEAREST within
 *     that level keeps the texels hard (full trilinear was tried and box-
 *     blurred the distance into mush). Anisotropy sharpens glancing floors.
 *   • Cutout sprites use the same filter plus a lower alphaTest, because
 *     box-filtered mips pull edge alpha below 0.5 and would otherwise erode
 *     sprites at distance.
 */
const loader = new THREE.TextureLoader()
const cache = new Map<string, THREE.Texture>()

// Set once by the engine after renderer creation (before the world builds),
// clamped here to a sane level — full 16× is wasted on 64px textures.
let maxAnisotropy = 1
export const setMaxAnisotropy = (n: number): void => {
  maxAnisotropy = Math.min(8, Math.max(1, n))
}

// ─── Asset detail level (player setting) ────────────────────────────────────
// Every generated asset ships in three resolutions (see
// scripts/generate-dream-assets.mjs): `name.png` (low — the authentic
// reference style), `name.2x.png` (medium), `name.4x.png` (high). The level
// picks the file; world sizes/UV repeats are resolution-independent, so a
// change only swaps texel density. `setTextureDetailLevel` LIVE-swaps the
// image of every cached texture — no scene rebuild needed.
export type DetailLevel = 'low' | 'medium' | 'high'

let detailLevel: DetailLevel = 'low'

export const detailSuffixOf = (level: DetailLevel): '' | '.2x' | '.4x' =>
  level === 'high' ? '.4x' : level === 'medium' ? '.2x' : ''

const assetUrl = (name: string): string =>
  prependBaseUrl(`/images/dream/${name}${detailSuffixOf(detailLevel)}.png`)

export const getTextureDetailLevel = (): DetailLevel => detailLevel

export const setTextureDetailLevel = (level: DetailLevel): void => {
  if (level === detailLevel) return
  detailLevel = level
  for (const tex of cache.values()) {
    const name = tex.userData.assetName as string | undefined
    if (!name) continue
    loader.load(assetUrl(name), (loaded) => {
      tex.image = loaded.image
      tex.needsUpdate = true // mips regenerate automatically
    })
  }
}

export const loadPixelTexture = (
  name: string,
  repeatX = 1,
  repeatY = 1,
  opts: { cutout?: boolean } = {}
): THREE.Texture => {
  const key = `${name}|${repeatX}|${repeatY}|${opts.cutout ? 'c' : 't'}`
  const cached = cache.get(key)
  if (cached) return cached
  const tex = loader.load(assetUrl(name))
  tex.userData.assetName = name
  tex.magFilter = THREE.NearestFilter
  tex.generateMipmaps = true
  tex.minFilter = THREE.NearestMipmapLinearFilter // hard texels per mip, blend between mips
  tex.anisotropy = maxAnisotropy // steadies floors/walls at glancing angles
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.repeat.set(repeatX, repeatY)
  cache.set(key, tex)
  return tex
}

/** Opaque tiled surface (walls, floors, crates). */
export const tiledMaterial = (name: string, repeatX = 1, repeatY = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ map: loadPixelTexture(name, repeatX, repeatY) })

/** Alpha-cutout material (billboards, fences) — hard edges via alphaTest so
 *  sprites never need transparency sorting. 0.4 (not 0.5) because mip
 *  box-filtering dilutes edge alpha and 0.5 erodes distant sprites. */
export const cutoutMaterial = (name: string, opts: { doubleSide?: boolean; tint?: number } = {}): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    map: loadPixelTexture(name, 1, 1, { cutout: true }),
    alphaTest: 0.4,
    transparent: false,
    color: opts.tint ?? 0xffffff,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
  })

export const disposeTextureCache = (): void => {
  for (const tex of cache.values()) tex.dispose()
  cache.clear()
}
