import * as THREE from 'three'
import type { Poi } from '@/game/systems/poi'

/**
 * Builds the 3D marker for a player-placed point of interest: a tall banner
 * pole with a coloured pennant, so it stands out across the town. The floating
 * name itself is shown through the engine's focus system (an interactable is
 * registered alongside by the scene).
 */
export const buildPoiMarker = (poi: Poi): THREE.Group => {
  const g = new THREE.Group()
  g.position.set(poi.x, 0, poi.z)
  const wood = new THREE.MeshBasicMaterial({ color: 0x6a4a28 })
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.12), wood)
  pole.position.y = 1.6
  g.add(pole)
  // pennant flag
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xe8b23a, side: THREE.DoubleSide }))
  flag.position.set(0.5, 2.9, 0)
  g.add(flag)
  // base cairn
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0x6b6b73 }))
  base.position.y = 0.15
  g.add(base)
  return g
}
