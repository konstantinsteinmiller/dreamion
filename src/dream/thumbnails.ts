import * as THREE from 'three'
import { ref } from 'vue'
import { ALL_G2_PROPS } from './g2props'

/**
 * On-demand thumbnails for the level-editor palette. Each prop is rendered once
 * into a tiny offscreen WebGL canvas (reusing the game's shared, already-loaded
 * materials/textures) and cached as a PNG data-URL. Rendering is spread across
 * frames so opening the palette never hitches.
 */

const SIZE = 96

export const thumbCache = ref<Record<string, string>>({})

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let started = false

const setup = (): void => {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(SIZE, SIZE)
  renderer.setClearColor(0x000000, 0)
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200)
}

const box = new THREE.Box3()
const size = new THREE.Vector3()
const center = new THREE.Vector3()

const renderOne = (id: string): string => {
  const prop = ALL_G2_PROPS.find((p) => p.id === id)
  if (!prop || !renderer || !scene || !camera) return ''
  const node = prop.build()
  scene.add(node)
  box.setFromObject(node)
  if (box.isEmpty()) { scene.remove(node); return '' }
  box.getSize(size)
  box.getCenter(center)
  const r = Math.max(size.x, size.y, size.z) * 0.5 || 1
  const dist = r * 3.1
  // three-quarter view, slightly above
  camera.position.set(center.x + dist * 0.8, center.y + Math.max(dist * 0.6, size.y * 0.45), center.z + dist)
  camera.lookAt(center.x, center.y - size.y * 0.05, center.z)
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  scene.remove(node)
  node.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
  return url
}

/** Render every missing thumbnail across idle frame-chunks (call on panel open). */
export const ensureThumbnails = (): void => {
  if (started) return
  started = true
  if (!renderer) setup()
  const ids = ALL_G2_PROPS.map((p) => p.id)
  let i = 0
  const step = (): void => {
    const t0 = performance.now()
    const batch: Record<string, string> = {}
    while (i < ids.length && performance.now() - t0 < 10) {
      const id = ids[i++]!
      if (!thumbCache.value[id]) batch[id] = renderOne(id)
    }
    if (Object.keys(batch).length) thumbCache.value = { ...thumbCache.value, ...batch }
    if (i < ids.length) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
