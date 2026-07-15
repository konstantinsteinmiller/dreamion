import * as THREE from 'three'
import { buildWorld, type DreamWorld } from './world'
import { PlayerController, EYE_HEIGHT, type MoveInput } from './player'
import { cutoutMaterial, disposeTextureCache, setMaxAnisotropy, getTextureDetailLevel, type DetailLevel } from './textures'
import { findFocus, triggerInteract, type Interactable } from '@/game/interactables'

/**
 * The Dreamion render/logic engine.
 *
 * • Renders at a REDUCED internal resolution (≈1/3 of CSS pixels, capped)
 *   and lets the canvas upscale with `image-rendering: pixelated` — this is
 *   what gives even 3D geometry edges the chunky pixel look of the
 *   reference, and it slashes fill-rate cost on mobile for free.
 * • One RAF loop: clamped-dt logic step (skipped while paused) + render.
 * • Y-billboarding pass for all sprite props, water UV scroll, shard
 *   bob/spin, pooled pickup-sparkle particles.
 *
 * The engine owns keyboard + pointer-lock mouse input; the Vue scene feeds
 * touch input in through `setTouchMove` / `addTouchLook` / `pressJump`.
 */

// Internal render resolution per detail level. LOW is the authentic chunky
// reference look (1/3 of CSS pixels); higher levels render finer so the
// 2×/4× texture variants can actually resolve on screen. HIGH keeps a mild
// 1.5× pixelation so the art direction stays pixel-art, just fine-grained.
const RENDER_DETAIL: Record<DetailLevel, { pixelScale: number; maxInternalWidth: number }> = {
  low: { pixelScale: 3, maxInternalWidth: 700 },
  medium: { pixelScale: 2, maxInternalWidth: 1100 },
  high: { pixelScale: 1.5, maxInternalWidth: 1600 }
}
const SHARD_PICKUP_RADIUS = 1.3
const NPC_NEAR_RADIUS = 3.2

interface Shard {
  id: string
  mesh: THREE.Mesh
  baseY: number
  collected: boolean
}

interface Sparkle {
  mesh: THREE.Mesh
  vx: number
  vy: number
  vz: number
  life: number
  active: boolean
}

export interface EngineCallbacks {
  onShardCollected: (id: string) => void
  onNpcNear: (near: boolean) => void
  /** Sim tick (skipped while paused) — game-layer clocks hook here. */
  onTick?: (dt: number) => void
  /** Focused interactable changed (null = nothing in focus). */
  onFocusChange?: (focus: Interactable | null) => void
  /** Per-frame screen position (in %) of the focus label anchor. */
  onFocusScreen?: (xPct: number, yPct: number, visible: boolean) => void
  /** Fired after the camera is positioned each render, before draw — the
   *  scene projects floating labels (SVM barks) here via `projectToScreen`. */
  onAfterRender?: () => void
}

export class DreamEngine {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private world: DreamWorld
  readonly player = new PlayerController()
  private callbacks: EngineCallbacks
  private canvas: HTMLCanvasElement

  private rafId = 0
  private lastT = 0
  private time = 0
  private paused = false
  private disposed = false

  private keys = new Set<string>()
  private touchMove = { x: 0, y: 0 } // joystick: y>0 = forward, x>0 = right
  private jumpQueued = false
  private sneaking = false
  private duck = 0 // eased 0→1 ducking amount for the sneak camera
  private lookDx = 0
  private lookDy = 0
  private controlsLockedUntil = 0

  private shards: Shard[] = []
  private sparkles: Sparkle[] = []
  private npcWasNear = false
  private focus: Interactable | null = null
  private focusProject = new THREE.Vector3()
  private projectVec = new THREE.Vector3()
  private aimDir = new THREE.Vector3()

  // ── camera modes (rebindable keys set by the scene) ──
  private thirdPerson = false
  private cameraKey = 'KeyG'
  private lookBackKey = 'KeyF'
  private sprintKeys: string[] = ['ShiftLeft', 'ShiftRight']
  private avatarFront: THREE.Mesh | null = null
  private avatarBack: THREE.Mesh | null = null
  private avatarWeapon: THREE.Object3D | null = null
  private avatarBlade: THREE.Mesh | null = null
  private armed = false
  private swingStart = -1 // performance.now() of the last melee swing

  constructor(
    canvas: HTMLCanvasElement,
    collectedShardIds: string[],
    callbacks: EngineCallbacks,
    worldBuilder: () => DreamWorld = buildWorld
  ) {
    this.canvas = canvas
    this.callbacks = callbacks
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(1)
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 500)
    this.scene.fog = new THREE.Fog(0x0a1420, 22, 78)
    this.scene.background = new THREE.Color(0x05080f)

    // must be known BEFORE the world builds/loads any texture (aniso is per-texture)
    setMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy())
    this.world = worldBuilder()
    // QA handle (same pattern as window.__saveManager): lets smoke scripts /
    // live QA reposition the player and inspect engine state.
    ;(window as unknown as { __dreamEngine?: DreamEngine }).__dreamEngine = this
    this.scene.add(this.world.group)
    this.buildShards(collectedShardIds)
    this.buildSparklePool()

    this.resize()
    window.addEventListener('resize', this.resize)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    document.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('blur', this.onBlur)
  }

  // ─── shards ────────────────────────────────────────────────────────────
  private buildShards(collectedIds: string[]): void {
    for (const spot of this.world.shardSpots) {
      const geo = new THREE.PlaneGeometry(0.52, 0.78)
      const mesh = new THREE.Mesh(geo, cutoutMaterial('shard', { doubleSide: true }))
      const baseY = 0.9
      mesh.position.set(spot.x, baseY, spot.z)
      const collected = collectedIds.includes(spot.id)
      mesh.visible = !collected
      this.scene.add(mesh)
      this.shards.push({ id: spot.id, mesh, baseY, collected })
    }
  }

  /** Reset all shards to uncollected (the "dream again" loop). */
  resetShards(): void {
    for (const s of this.shards) {
      s.collected = false
      s.mesh.visible = true
    }
  }

  // ─── sparkle particle pool (shard pickup burst) ────────────────────────
  private sparkleMaterial = new THREE.MeshBasicMaterial({
    color: 0xbdf6ff,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  })

  private buildSparklePool(): void {
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), this.sparkleMaterial)
      mesh.visible = false
      this.scene.add(mesh)
      this.sparkles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, active: false })
    }
  }

  private burstSparkles(x: number, y: number, z: number): void {
    let spawned = 0
    for (const s of this.sparkles) {
      if (s.active) continue
      s.active = true
      s.life = 0.55 + Math.random() * 0.25
      const ang = Math.random() * Math.PI * 2
      const sp = 1.2 + Math.random() * 1.6
      s.vx = Math.cos(ang) * sp
      s.vz = Math.sin(ang) * sp
      s.vy = 1.5 + Math.random() * 2
      s.mesh.position.set(x, y, z)
      s.mesh.visible = true
      if (++spawned >= 14) break
    }
  }

  private stepSparkles(dt: number): void {
    for (const s of this.sparkles) {
      if (!s.active) continue
      s.life -= dt
      if (s.life <= 0) {
        s.active = false
        s.mesh.visible = false
        continue
      }
      s.vy -= 5 * dt
      s.mesh.position.x += s.vx * dt
      s.mesh.position.y += s.vy * dt
      s.mesh.position.z += s.vz * dt
      s.mesh.rotation.y = Math.atan2(
        this.camera.position.x - s.mesh.position.x,
        this.camera.position.z - s.mesh.position.z
      )
      const f = Math.min(1, s.life / 0.3)
      s.mesh.scale.setScalar(f)
    }
  }

  // ─── input ─────────────────────────────────────────────────────────────
  private onKeyDown = (e: KeyboardEvent): void => {
    const tgt = e.target
    if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
    this.keys.add(e.code)
    if (e.code === 'KeyE' && !e.repeat) this.interact()
    if (e.code === this.cameraKey && !e.repeat) this.toggleCamera()
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code)
  }

  private onBlur = (): void => {
    this.keys.clear()
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (document.pointerLockElement !== this.canvas) return
    this.lookDx += e.movementX * 0.0023
    this.lookDy += e.movementY * 0.0023
  }

  /** Touch joystick vector: x right, y forward, each -1..1 (may exceed → run). */
  setTouchMove(x: number, y: number): void {
    this.touchMove.x = x
    this.touchMove.y = y
  }

  addTouchLook(dxPx: number, dyPx: number): void {
    this.lookDx += dxPx * 0.0042
    this.lookDy += dyPx * 0.0042
  }

  pressJump(): void {
    this.jumpQueued = true
  }

  /** Act on the current focus (E key / mobile context button). */
  interact(): void {
    if (this.paused || !this.focus) return
    triggerInteract(this.focus)
  }

  /** Configure the rebindable camera/sprint keys (from the settings menu). */
  setCameraKeys(camera: string, lookBack: string, sprint: string[]): void {
    this.cameraKey = camera
    this.lookBackKey = lookBack
    this.sprintKeys = sprint.length ? sprint : ['ShiftLeft', 'ShiftRight']
  }

  /** Toggle first/third-person view. Lazily builds the player avatar. */
  toggleCamera(): boolean {
    this.thirdPerson = !this.thirdPerson
    if (this.thirdPerson && !this.avatarFront) this.buildAvatar()
    const vis = this.thirdPerson
    if (this.avatarFront) this.avatarFront.visible = vis
    if (this.avatarBack) this.avatarBack.visible = vis
    return this.thirdPerson
  }

  /** The id of the interactable currently under the crosshair (or null). */
  focusedId(): string | null { return this.focus?.id ?? null }

  isThirdPerson(): boolean { return this.thirdPerson }

  private buildAvatar(): void {
    const mk = (tex: string): THREE.Mesh => {
      const geo = new THREE.PlaneGeometry(0.95, 1.55)
      geo.translate(0, 0.78, 0)
      const m = new THREE.Mesh(geo, cutoutMaterial(tex, { doubleSide: true }))
      m.renderOrder = 1
      this.scene.add(m)
      return m
    }
    this.avatarFront = mk('npc')
    this.avatarBack = mk('npc-back')
    // a sword in the avatar's hand (shown while a weapon is drawn)
    const wgeo = new THREE.PlaneGeometry(0.32, 0.8)
    wgeo.translate(0, 0.28, 0)
    const w = new THREE.Group()
    const blade = new THREE.Mesh(wgeo, cutoutMaterial('weapon-sword', { doubleSide: true }))
    blade.position.x = 0.32 // held out to the avatar's side
    w.add(blade)
    w.renderOrder = 0 // draw before the body so depth-test lets the torso occlude it
    w.visible = false
    this.scene.add(w)
    this.avatarWeapon = w
    this.avatarBlade = blade
    this.applyAvatarWeapon()
  }

  private avatarWeaponIcon: string | null = null
  private avatarWeaponMelee = true
  private applyAvatarWeapon(): void {
    if (!this.avatarBlade) return
    const icon = this.avatarWeaponIcon
    // melee → the dedicated sword sprite; ranged/magic → the drawn item's icon
    // (bow, rune, scroll…) so the avatar holds what's actually selected; magic
    // with no held item → empty hand (cast from the palm), never a stray sword
    if (this.avatarWeaponMelee) {
      this.avatarBlade.visible = true
      this.avatarBlade.material = cutoutMaterial('weapon-sword', { doubleSide: true })
    } else if (icon) {
      this.avatarBlade.visible = true
      this.avatarBlade.material = cutoutMaterial(`item-${icon}`, { doubleSide: true })
    } else {
      this.avatarBlade.visible = false
    }
  }

  /** Tell the third-person avatar which weapon is drawn so it holds the right
   *  thing (a sword for melee, the item icon for bow/rune/scroll). */
  setAvatarWeapon(icon: string | null, melee: boolean): void {
    this.avatarWeaponIcon = icon
    this.avatarWeaponMelee = melee
    this.applyAvatarWeapon()
  }

  /** A weapon is drawn (shows the weapon on the third-person avatar). */
  setArmed(armed: boolean): void { this.armed = armed; if (armed && !this.avatarWeapon) this.buildAvatar() }
  /** Kick off a melee swing animation on the avatar's sword. */
  swingWeapon(): void { this.swingStart = performance.now() }

  /** The world this engine is running (gauntlet scenes read extra fields). */
  getWorld(): DreamWorld {
    return this.world
  }

  /** Freeze movement for `ms` — Gothic's pickup-animation control lock
   *  (the design doc's "engine locks the player's controls and initiates
   *  a skeletal pickup animation" beat). Look stays free. */
  lockControls(ms: number): void {
    this.controlsLockedUntil = performance.now() + ms
  }

  private gatherInput(): MoveInput {
    if (performance.now() < this.controlsLockedUntil) {
      return { forward: 0, strafe: 0, run: false, jump: false, sneak: this.sneaking }
    }
    const k = this.keys
    let forward = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
    let strafe = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
    let run = this.sprintKeys.some((c) => k.has(c))
    const tm = Math.hypot(this.touchMove.x, this.touchMove.y)
    if (tm > 0.08) {
      forward = this.touchMove.y
      strafe = this.touchMove.x
      run = tm > 0.92 // push the stick to its edge to run
    }
    const jump = this.jumpQueued || k.has('Space')
    this.jumpQueued = false
    return { forward, strafe, run: run && !this.sneaking, jump, sneak: this.sneaking }
  }

  /** Sneak (duck + half speed). Scenes toggle this on the sneak keybind. */
  setSneaking(v: boolean): void { this.sneaking = v }
  toggleSneak(): boolean { this.sneaking = !this.sneaking; return this.sneaking }
  isSneaking(): boolean { return this.sneaking }

  // ─── lifecycle ─────────────────────────────────────────────────────────
  setPaused(paused: boolean): void {
    this.paused = paused
  }

  isPaused(): boolean {
    return this.paused
  }

  start(): void {
    this.lastT = 0
    this.rafId = requestAnimationFrame(this.loop)
  }

  resize = (): void => {
    const { pixelScale, maxInternalWidth } = RENDER_DETAIL[getTextureDetailLevel()]
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    let iw = Math.round(w / pixelScale)
    if (iw > maxInternalWidth) iw = maxInternalWidth
    const ih = Math.max(1, Math.round(iw * (h / Math.max(1, w))))
    this.renderer.setSize(iw, ih, false)
    this.camera.aspect = iw / ih
    this.camera.updateProjectionMatrix()
  }

  private loop = (t: number): void => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.loop)
    const dt = this.lastT ? Math.min((t - this.lastT) / 1000, 0.05) : 1 / 60
    this.lastT = t

    if (!this.paused) {
      this.time += dt
      this.step(dt)
    }
    this.render()
  }

  private step(dt: number): void {
    this.callbacks.onTick?.(dt)

    // look (mouse + touch deltas accumulated since last frame)
    this.player.addLook(this.lookDx, this.lookDy)
    this.lookDx = 0
    this.lookDy = 0
    this.player.update(dt, this.gatherInput(), this.world.colliders, this.world.bounds, this.world.climbZones ?? [], this.world.surfaces ?? [])

    // focus: nearest enabled interactable in the view cone
    const focus = findFocus(this.player.x, this.player.z, this.player.yaw, this.player.y)
    if (focus?.id !== this.focus?.id) {
      this.focus = focus
      this.callbacks.onFocusChange?.(focus)
    }

    // water scroll
    if (this.world.waterTexture) {
      this.world.waterTexture.offset.x = this.time * 0.018
      this.world.waterTexture.offset.y = this.time * 0.008
    }

    // shards: bob + spin + pickup check
    for (const s of this.shards) {
      if (s.collected) continue
      s.mesh.position.y = s.baseY + Math.sin(this.time * 2.2 + s.baseY * 7 + s.mesh.position.x) * 0.14
      s.mesh.rotation.y += dt * 2.4
      const dx = s.mesh.position.x - this.player.x
      const dz = s.mesh.position.z - this.player.z
      if (dx * dx + dz * dz < SHARD_PICKUP_RADIUS * SHARD_PICKUP_RADIUS) {
        s.collected = true
        s.mesh.visible = false
        this.burstSparkles(s.mesh.position.x, s.mesh.position.y, s.mesh.position.z)
        this.callbacks.onShardCollected(s.id)
      }
    }
    this.stepSparkles(dt)

    // NPC proximity edge
    const ndx = this.world.npcPos.x - this.player.x
    const ndz = this.world.npcPos.z - this.player.z
    const near = ndx * ndx + ndz * ndz < NPC_NEAR_RADIUS * NPC_NEAR_RADIUS
    if (near !== this.npcWasNear) {
      this.npcWasNear = near
      this.callbacks.onNpcNear(near)
    }
  }

  private render(): void {
    const p = this.player
    // ease the camera into a ducked position while sneaking
    this.duck += ((this.sneaking ? 1 : 0) - this.duck) * 0.2
    const eyeY = p.y + EYE_HEIGHT * (1 - 0.4 * this.duck) + p.bobOffset
    // hold the look-back key to spin the view 180° (movement stays forward)
    const lookBack = this.keys.has(this.lookBackKey)
    const viewYaw = p.yaw + (lookBack ? Math.PI : 0)
    this.camera.rotation.order = 'YXZ'
    if (this.thirdPerson) {
      const dist = 4.2
      const fx = -Math.sin(viewYaw)
      const fz = -Math.cos(viewYaw)
      // camera trails behind the view direction, raised over the shoulder
      this.camera.position.set(p.x - fx * dist, eyeY + 1.1, p.z - fz * dist)
      this.camera.rotation.y = viewYaw
      this.camera.rotation.x = p.pitch - 0.14
      // position + orient the player avatar (facing the true movement yaw)
      if (this.avatarFront && this.avatarBack) {
        // show the BACK to the camera when it trails behind the player facing
        const cfx = -Math.sin(p.yaw)
        const cfz = -Math.cos(p.yaw)
        const toCam = (this.camera.position.x - p.x) * cfx + (this.camera.position.z - p.z) * cfz
        const showBack = toCam < 0
        this.avatarFront.visible = !showBack
        this.avatarBack.visible = showBack
        const bill = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z)
        for (const av of [this.avatarFront, this.avatarBack]) {
          av.position.set(p.x, p.bobOffset, p.z)
          av.rotation.y = bill
        }
        // the drawn sword in the avatar's hand, swinging on attack — pushed
        // just BEHIND the body plane so the torso occludes the part crossing it
        // (otherwise the blade renders through the character's chest)
        if (this.avatarWeapon) {
          this.avatarWeapon.visible = this.armed
          if (this.armed) {
            const dl = Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z) || 1
            const bx = (p.x - this.camera.position.x) / dl
            const bz = (p.z - this.camera.position.z) / dl
            this.avatarWeapon.position.set(p.x + bx * 0.3, p.bobOffset + 0.55, p.z + bz * 0.3)
            this.avatarWeapon.rotation.y = bill
            const se = (performance.now() - this.swingStart) / 1000
            const swinging = this.swingStart >= 0 && se < 0.26
            this.avatarWeapon.rotation.z = swinging ? -1.0 + Math.sin((se / 0.26) * Math.PI) * 2.4 : -0.5
          }
        }
      }
    } else {
      this.camera.position.set(p.x, eyeY, p.z)
      this.camera.rotation.y = viewYaw
      this.camera.rotation.x = p.pitch
      if (this.avatarFront) this.avatarFront.visible = false
      if (this.avatarBack) this.avatarBack.visible = false
      if (this.avatarWeapon) this.avatarWeapon.visible = false
    }

    // Y-billboard every sprite toward the camera
    for (const b of this.world.billboards) {
      b.rotation.y = Math.atan2(this.camera.position.x - b.position.x, this.camera.position.z - b.position.z)
    }

    // focus label anchor → screen % (after camera transforms are current)
    if (this.callbacks.onFocusScreen) {
      const f = this.focus
      if (f) {
        // labelY is measured from the object's own floor (f.y), so a label on an
        // upper-floor NPC hovers over its head, not down at ground level
        this.focusProject.set(f.x, (f.y ?? 0) + f.labelY, f.z).project(this.camera)
        const v = this.focusProject
        if (v.z < 1) {
          this.callbacks.onFocusScreen((v.x + 1) * 50, (1 - v.y) * 50, true)
        } else {
          this.callbacks.onFocusScreen(0, 0, false)
        }
      } else {
        this.callbacks.onFocusScreen(0, 0, false)
      }
    }

    this.callbacks.onAfterRender?.()

    this.renderer.render(this.scene, this.camera)
  }

  /** The ground point (y=0) under the crosshair, for the level editor's
   *  place-where-you-look behaviour. Falls back to `maxDist` ahead when the
   *  camera isn't angled down at the floor. */
  /** Where the crosshair meets a horizontal plane at `planeY` (default the
   *  ground, y=0). Pass the player's feet height to aim on the floor they stand
   *  on — e.g. the guild mezzanine, so editor drops land upstairs, not below. */
  groundAimPoint(maxDist = 8, planeY = 0): { x: number; z: number } {
    const dir = this.aimDir
    this.camera.getWorldDirection(dir)
    const eye = this.camera.position
    if (dir.y < -0.03) {
      const t = Math.min(maxDist * 3, (planeY - eye.y) / dir.y)
      return { x: eye.x + dir.x * t, z: eye.z + dir.z * t }
    }
    const h = Math.hypot(dir.x, dir.z) || 1
    return { x: this.player.x + (dir.x / h) * maxDist, z: this.player.z + (dir.z / h) * maxDist }
  }

  /** Project a world point to screen percentages. `visible` is false when
   *  the point is behind the camera. Used for floating labels (SVM barks). */
  projectToScreen(x: number, y: number, z: number): { xPct: number; yPct: number; visible: boolean } {
    this.projectVec.set(x, y, z).project(this.camera)
    const v = this.projectVec
    return { xPct: (v.x + 1) * 50, yPct: (1 - v.y) * 50, visible: v.z < 1 }
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('blur', this.onBlur)
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) m.dispose()
      }
    })
    disposeTextureCache()
    this.renderer.dispose()
  }
}
