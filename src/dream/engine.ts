import * as THREE from 'three'
import { buildWorld, type DreamWorld } from './world'
import { PlayerController, EYE_HEIGHT, type MoveInput } from './player'
import { cutoutMaterial, disposeTextureCache, setMaxAnisotropy, getTextureDetailLevel, type DetailLevel } from './textures'
import { findFocus, triggerInteract, type Interactable } from '@/game/interactables'
import { debugMode } from '@/game/systems/debug'
import { swingPose, SWING_MS, GUARD_SHOULDER, IDLE_WRIST } from './swingAnim'
import { bowPose, BOW_MS, BOW_READY, BOW_FRAMES, bowFrame } from './bowAnim'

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
const RAY_CENTER = new THREE.Vector2(0, 0) // crosshair (screen centre) for surface raycasts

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
  private cinePose: { x: number; y: number; z: number; yaw: number; pitch: number } | null = null

  private shards: Shard[] = []
  private sparkles: Sparkle[] = []
  private npcWasNear = false
  private focus: Interactable | null = null
  private focusProject = new THREE.Vector3()
  private projectVec = new THREE.Vector3()
  private aimDir = new THREE.Vector3()
  private _ray = new THREE.Raycaster()

  // ── camera modes (rebindable keys set by the scene) ──
  private thirdPerson = false
  private cameraKey = 'KeyG'
  private lookBackKey = 'KeyF'
  private sprintKeys: string[] = ['ShiftLeft', 'ShiftRight']
  // hidden sprint cheat: hold a sprint key + Mouse4 (the thumb "back" button) to
  // triple run speed. Only unlocked on localhost or in cheat mode ("cmarc").
  private mouse4Down = false
  private readonly cheatHost = /^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(location.hostname)
  private avatarFront: THREE.Mesh | null = null
  private avatarBack: THREE.Mesh | null = null
  // the sword arm is a rig, not a floating card: a shoulder pivot carries the
  // upper+fore arm, a hand pivot at its end carries the blade. The swing rotates
  // the shoulder through a big arc (grip travels) with a wrist snap at the hand.
  private avatarWeapon: THREE.Object3D | null = null // shoulder pivot (the rig root)
  private avatarHand: THREE.Object3D | null = null // hand pivot (wrist)
  private avatarArm: THREE.Mesh | null = null // upper/fore arm sprite
  private avatarBlade: THREE.Mesh | null = null // the sword
  private avatarTrail: THREE.Mesh | null = null // additive swing-arc swoosh
  private avatarSheath: THREE.Mesh | null = null // scabbard worn at the hip when a melee weapon is equipped but sheathed
  private avatarEquippedMelee = false // a melee weapon is EQUIPPED (drives the hip sheath even when not drawn)
  private avatarWristCur = 0 // damped wrist angle, smooths the idle-carry ↔ swing hand-off
  // the held BOW rig (ranged mode): a billboarded stave presented in front of the
  // chest, its spritesheet frame stepped through the draw, rolled so the arrow
  // points along the aim. Separate from the sword blade — a shot is a pull+loose,
  // not an arc, so it gets its own draw-cycle art + pose (bowAnim.ts).
  private avatarBow: THREE.Mesh | null = null
  private avatarBowFrames: THREE.MeshBasicMaterial[] = [] // bow-draw0..N, swapped by draw amount
  private avatarWeaponMode: 'melee' | 'ranged' | 'magic' = 'melee'
  private bowStart = -1 // performance.now() of the last loosed shot
  private bowPresentCur = 0 // damped bow-present amount, smooths the ready↔draw hand-off
  private armed = false
  private swingStart = -1 // performance.now() of the last melee swing
  /** QA hook: when set, pins the swing arc at this progress (0..1) regardless of
   *  the clock, so a headless filmstrip can capture any frame. null = normal. */
  swingProgressOverride: number | null = null
  /** QA hook: pins the BOW shot at this progress (0..1). null = clock-driven. */
  bowProgressOverride: number | null = null
  private avatarSideCur = 0.16 // damped shoulder side-offset (idle carries the sword out to the side, the swing pivots at the true shoulder)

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
    ;(window as unknown as { THREE?: typeof THREE }).THREE = THREE // QA: screen-projection in capture harnesses
    this.scene.add(this.world.group)
    this.buildShards(collectedShardIds)
    this.buildSparklePool()

    this.resize()
    window.addEventListener('resize', this.resize)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    document.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('mousedown', this.onMouseBtnDown)
    document.addEventListener('mouseup', this.onMouseBtnUp)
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
    this.mouse4Down = false // released state while the window is unfocused
  }

  // Mouse4 = the thumb "back" button (MouseEvent.button === 3). Track it for the
  // hidden sprint cheat; preventDefault stops the browser navigating back.
  private onMouseBtnDown = (e: MouseEvent): void => {
    if (e.button === 3) { this.mouse4Down = true; e.preventDefault() }
  }
  private onMouseBtnUp = (e: MouseEvent): void => {
    if (e.button === 3) { this.mouse4Down = false; e.preventDefault() }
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
    // ── the sword-ARM rig ──────────────────────────────────────────────────
    // shoulder pivot (rig root) → arm sprite reaching down to the hand → hand
    // pivot → blade. Built along local -Y (arm hangs DOWN at guard); the swing
    // rotates the shoulder so the arm sweeps up over the shoulder then down
    // across the body, carrying the blade with it. All sub-sprites lie in the
    // billboard's screen plane, so a single group.rotation.y billboards the lot.
    const shoulder = new THREE.Group()
    const ARM_LEN = 0.62
    // The rig is the NEAR arm holding the sword toward the camera, so it must
    // always draw OVER the body — which it does by GEOMETRY: the render loop
    // pulls every rig sprite a hair TOWARD the camera off the torso billboard,
    // so an ordinary depth test already resolves it (no z-fight). depthWrite
    // stays off so the pieces layer by renderOrder (trail < arm < blade)
    // without self-occlusion. depthTest stays ON — turning it off drew the
    // arm, blade and hip sheath through solid walls.
    const overlay = (mat: THREE.Material): THREE.Material => {
      const m = mat as THREE.MeshBasicMaterial
      m.depthWrite = false
      return m
    }
    const RIG_ORDER = 20 // above the body (1) and its cores
    // upper+fore arm as one tapered sprite from the shoulder to the fist
    const armGeo = new THREE.PlaneGeometry(0.2, ARM_LEN)
    armGeo.translate(0, -ARM_LEN / 2, 0) // extends DOWN from the shoulder pivot
    const arm = new THREE.Mesh(armGeo, overlay(cutoutMaterial('swing-arm', { doubleSide: true })))
    arm.renderOrder = RIG_ORDER
    shoulder.add(arm)
    // hand pivot at the arm's end
    const hand = new THREE.Group()
    hand.position.y = -ARM_LEN
    shoulder.add(hand)
    // the sword, gripped at the fist and reaching out along the forearm line
    const bgeo = new THREE.PlaneGeometry(0.34, 0.92)
    bgeo.translate(0, -0.34, 0) // hilt at the hand, blade points down past it at guard
    const blade = new THREE.Mesh(bgeo, overlay(cutoutMaterial('weapon-sword', { doubleSide: true })))
    blade.renderOrder = RIG_ORDER + 1 // the blade over the arm
    hand.add(blade)
    shoulder.renderOrder = RIG_ORDER
    shoulder.visible = false
    this.scene.add(shoulder)
    this.avatarWeapon = shoulder
    this.avatarHand = hand
    this.avatarArm = arm
    this.avatarBlade = blade
    // the SWING TRAIL — an additive crescent that flashes along the blade's path
    // through the strike, so the eye reads the arc the sword carved. A separate
    // top-level mesh (not a rig child) so it can be oriented to the cut and faded
    // on its own envelope. Drawn UNDER the blade, OVER the body.
    const tgeo = new THREE.PlaneGeometry(1.7, 1.7)
    const tmat = cutoutMaterial('swing-trail', { doubleSide: true }) as THREE.MeshBasicMaterial
    tmat.blending = THREE.AdditiveBlending
    tmat.depthWrite = false // depth-TESTED like the rig, so walls occlude the crescent
    tmat.transparent = true
    const trail = new THREE.Mesh(tgeo, tmat)
    trail.renderOrder = RIG_ORDER - 1
    trail.visible = false
    this.scene.add(trail)
    this.avatarTrail = trail
    // the HIP SHEATH — a scabbard worn at the belt when a melee weapon is
    // EQUIPPED but not drawn. Its own billboarded mesh, hung DOWN from a belt
    // pivot at the top (hilt) so a diagonal tilt reads as worn at the hip. Draws
    // over the torso like the rig (a hip item is always in front of the body).
    const shGeo = new THREE.PlaneGeometry(0.17, 0.62)
    shGeo.translate(0, -0.31, 0) // pivot at the belt (top), scabbard hangs below
    const sheath = new THREE.Mesh(shGeo, overlay(cutoutMaterial('sword-sheath', { doubleSide: true })))
    sheath.renderOrder = RIG_ORDER
    sheath.visible = false
    this.scene.add(sheath)
    this.avatarSheath = sheath
    // ── the held BOW: one billboarded plane whose material is swapped between the
    //    draw-cycle frames (bow-draw0..N) as the shot progresses. Drawn over the
    //    body like the rest of the rig (depthWrite off, depth-tested so walls
    //    occlude it). Authored fire-RIGHT; the render loop rolls it to the aim. ──
    this.avatarBowFrames = Array.from({ length: BOW_FRAMES }, (_, i) =>
      overlay(cutoutMaterial(`bow-draw${i}`, { doubleSide: true })) as THREE.MeshBasicMaterial
    )
    const bowGeo = new THREE.PlaneGeometry(0.92, 0.92)
    const bow = new THREE.Mesh(bowGeo, this.avatarBowFrames[0]!)
    bow.renderOrder = RIG_ORDER + 1
    bow.visible = false
    this.scene.add(bow)
    this.avatarBow = bow
    this.applyAvatarWeapon()
  }

  private avatarWeaponIcon: string | null = null
  private avatarWeaponMelee = true
  // A mining/chopping TOOL held in place of the weapon (pickaxe/axe). When set it
  // OWNS the blade slot — its sprite swings on the same rig as the sword — and
  // reverts to the normal weapon display when cleared back to null.
  private avatarToolIcon: 'pickaxe' | 'axe' | null = null
  private applyAvatarWeapon(): void {
    if (!this.avatarBlade) return
    const icon = this.avatarWeaponIcon
    // melee → the dedicated sword sprite; ranged/magic → the drawn item's icon
    // (bow, rune, scroll…) so the avatar holds what's actually selected; magic
    // with no held item → empty hand (cast from the palm), never a stray sword
    // NEVER show the separate arm sprite: the body sprite already has its own two
    // arms painted on, so a rig arm reads as a spurious THIRD arm. Only the BLADE
    // is shown — its grip still TRAVELS through the swing (the shoulder pivot moves
    // the hand), so the cut keeps its weight without a duplicate limb, and at rest
    // the sword hangs from the body's own hand at the hip.
    if (this.avatarArm) this.avatarArm.visible = false
    // the blade draws OVER the body like the arm (see buildAvatar) — reassigning
    // the material here must re-apply the rig flags (depthWrite off; depth TEST
    // stays on so walls occlude the blade)
    const overlay = (m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial => { m.depthWrite = false; return m }
    if (this.avatarToolIcon) {
      // a TOOL is up (mining/chopping): show its held sprite, not the sword. The
      // tool textures are authored on the sword's convention (business-end UP,
      // grip at the image bottom), so they use the same melee V-flip below.
      this.avatarBlade.visible = true
      this.avatarBlade.material = overlay(cutoutMaterial(`tool-${this.avatarToolIcon}`, { doubleSide: true }) as THREE.MeshBasicMaterial)
    } else if (this.avatarWeaponMode === 'melee') {
      this.avatarBlade.visible = true
      this.avatarBlade.material = overlay(cutoutMaterial('weapon-sword', { doubleSide: true }) as THREE.MeshBasicMaterial)
    } else if (this.avatarWeaponMode === 'magic' && icon) {
      // a rune/scroll in hand — cast from the icon (no bow rig)
      this.avatarBlade.visible = true
      this.avatarBlade.material = overlay(cutoutMaterial(`item-${icon}`, { doubleSide: true }) as THREE.MeshBasicMaterial)
    } else {
      // ranged (the dedicated bow rig draws it) or empty hand
      this.avatarBlade.visible = false
    }
    // V-ORIENTATION: the blade plane hangs DOWN from the fist, but the sword
    // texture is authored TIP-UP (grip at the image bottom) — un-flipped, the
    // GRIP rendered at the far (ground) end and the drawn sword read as planted
    // in the dirt. Melee mirrors V so the hilt lands at the fist and the tip
    // leads the swing arc; item icons (bow/rune/scroll) keep the authored way up.
    // (PlaneGeometry's V runs 1 on the top row of vertices, 0 on the bottom.)
    const flip = this.avatarWeaponMelee || this.avatarToolIcon != null
    const buv = (this.avatarBlade.geometry as THREE.BufferGeometry).attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < buv.count; i++) buv.setY(i, flip ? (i < 2 ? 0 : 1) : (i < 2 ? 1 : 0))
    buv.needsUpdate = true
  }

  /** Tell the third-person avatar which weapon is drawn so it holds the right
   *  thing: a sword for melee, the animated bow rig for ranged, the rune/scroll
   *  icon for magic. `mode` may be the boolean `melee` flag (legacy callers) or
   *  the explicit combat mode — passing the mode is what distinguishes a bow
   *  (ranged → bow rig) from a rune (magic → icon in hand). */
  setAvatarWeapon(icon: string | null, mode: 'melee' | 'ranged' | 'magic' | 'none' | boolean): void {
    const m: 'melee' | 'ranged' | 'magic' =
      typeof mode === 'boolean' ? (mode ? 'melee' : 'magic') : mode === 'none' ? 'magic' : mode
    this.avatarWeaponIcon = icon
    this.avatarWeaponMode = m
    this.avatarWeaponMelee = m === 'melee'
    this.applyAvatarWeapon()
  }

  /** Temporarily hold a mining/chopping TOOL in the avatar's right hand instead
   *  of the equipped weapon. Reuses the swing rig and the sword's corrected
   *  right-hand-in-front placement, so the tool sits and swings exactly where the
   *  blade would. `null` reverts to the normal weapon/idle display. Independent of
   *  the drawn weapon's melee/ranged mode — the tool always shows while set. */
  setAvatarTool(tool: 'pickaxe' | 'axe' | null): void {
    this.avatarToolIcon = tool
    if (tool && !this.avatarWeapon) this.buildAvatar()
    this.applyAvatarWeapon()
  }

  /** A weapon is drawn (shows the weapon on the third-person avatar). */
  setArmed(armed: boolean): void { this.armed = armed; if (armed && !this.avatarWeapon) this.buildAvatar() }
  /** A melee weapon is EQUIPPED (in the slot) — shows the scabbard at the hip
   *  while it is not drawn. Independent of `setArmed`: equipped-and-sheathed shows
   *  the sheath, drawn shows the blade in-hand and hides the sheath. */
  setEquippedMelee(present: boolean): void { this.avatarEquippedMelee = present; if (present && !this.avatarSheath) this.buildAvatar() }
  /** Kick off a melee swing animation on the avatar's sword. */
  swingWeapon(): void { this.swingStart = performance.now() }
  /** The swing's total length (ms) — exposed so QA/verification harnesses can
   *  step the arc frame by frame (they pin `swingStart` to a chosen progress). */
  get swingDurationMs(): number { return SWING_MS }
  /** Kick off a bow draw+loose animation on the avatar's held bow. */
  drawBow(): void { this.bowStart = performance.now() }
  /** The bow shot's total length (ms) — QA harnesses step it via bowProgressOverride. */
  get bowDurationMs(): number { return BOW_MS }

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

  /** Scripted CUTSCENE camera. While a pose is set, render() frames the scene
   *  from it instead of the player's eyes (sprites still billboard toward it) —
   *  the scene drives the pose over time for camera flights. Pass null to hand
   *  the camera back to the player. */
  setCinematicCamera(pose: { x: number; y: number; z: number; yaw: number; pitch: number } | null): void {
    this.cinePose = pose
  }

  /** Cutscene fog override — wide establishing shots need to see further than
   *  the gameplay fog's 22–78 m. Pass null to restore the default range. */
  setFog(near: number | null, far?: number): void {
    const f = this.scene.fog as THREE.Fog
    f.near = near ?? 22
    f.far = near != null && far != null ? far : 78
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
    // hidden cheat: a sprint key + Mouse4 held together triples run speed — only
    // when unlocked (localhost, or cheat mode toggled on with "cmarc")
    const shiftHeld = this.sprintKeys.some((c) => k.has(c))
    const sprintMult = this.mouse4Down && shiftHeld && (this.cheatHost || debugMode.value) ? 3 : 1
    return { forward, strafe, run: run && !this.sneaking, jump, sneak: this.sneaking, sprintMult }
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

    // focus: nearest enabled interactable in the view cone. Re-run the callback
    // every frame the focus is non-null (not just when the id changes) — the
    // label/prompt are live closures (door open/close state, i18n readiness),
    // so caching them only at focus-acquire time could freeze a stale or
    // untranslated string on screen until the player looks away and back.
    const focus = findFocus(this.player.x, this.player.z, this.player.yaw, this.player.y)
    const hadFocus = !!this.focus
    this.focus = focus
    if (focus || hadFocus) this.callbacks.onFocusChange?.(focus)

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
    if (this.thirdPerson && !this.cinePose) {
      const dist = 4.2
      const fx = -Math.sin(viewYaw)
      const fz = -Math.cos(viewYaw)
      // camera trails behind the view direction, raised over the shoulder
      this.camera.position.set(p.x - fx * dist, eyeY + 1.1, p.z - fz * dist)
      this.camera.rotation.y = viewYaw
      this.camera.rotation.x = p.pitch - 0.14
      // position + orient the player avatar (facing the true movement yaw)
      if (this.avatarFront && this.avatarBack) {
        // the avatar's vertical follows the PLAYER's own height (p.y) — jumps,
        // steps up onto a surface — plus the walk-bob. Previously it used only
        // p.bobOffset, so on a SPACE-jump the camera rose (eyeY has p.y) but the
        // body stayed planted on the ground. Every rig piece hangs off this.
        const bodyY = p.y + p.bobOffset
        // show the BACK to the camera when it trails behind the player facing
        const cfx = -Math.sin(p.yaw)
        const cfz = -Math.cos(p.yaw)
        const toCam = (this.camera.position.x - p.x) * cfx + (this.camera.position.z - p.z) * cfz
        const showBack = toCam < 0
        this.avatarFront.visible = !showBack
        this.avatarBack.visible = showBack
        const bill = Math.atan2(this.camera.position.x - p.x, this.camera.position.z - p.z)
        // ── the swing pose (drives BOTH the arm rig and the body) ──
        // `swingProgressOverride` (QA only) pins the arc at a fixed progress so a
        // headless harness can screenshot any frame without racing the clock.
        const prog = this.swingProgressOverride != null
          ? this.swingProgressOverride
          : this.swingStart >= 0 ? (performance.now() - this.swingStart) / SWING_MS : 2
        const swinging = prog >= 0 && prog < 1
        const pose = swinging ? swingPose(prog) : null
        // the arm hangs on the RIGHT of the front sprite, LEFT of the back — so
        // the swing must mirror when the camera sees the character's back, or a
        // right-handed cut would flip to the wrong shoulder.
        const hand = showBack ? -1 : 1
        // body: lean forward into the strike (a small screen-plane tilt) and step
        // the whole avatar forward along its facing at contact
        const lean = pose ? pose.lean * 0.28 * hand : 0
        const step = pose ? pose.step * 0.28 : 0
        const sfx = -Math.sin(p.yaw), sfz = -Math.cos(p.yaw) // avatar facing
        for (const av of [this.avatarFront, this.avatarBack]) {
          av.position.set(p.x + sfx * step, bodyY, p.z + sfz * step)
          av.rotation.y = bill
          av.rotation.z = lean
        }
        // the drawn sword ARM, swinging on attack. Positioned at the shoulder,
        // just in front of the body plane; the shoulder pivot carries the arm
        // through the swing arc, the hand adds the wrist snap.
        if (this.avatarWeapon && this.avatarHand) {
          // a drawn melee weapon OR a held mining/chopping tool shows the rig arm
          const showArm = (this.armed && this.avatarWeaponMelee) || this.avatarToolIcon != null
          this.avatarWeapon.visible = showArm
          if (showArm) {
            // Place the rig by the PLAYER'S OWN orientation, NOT the camera's: at
            // the RIGHT shoulder and IN FRONT of the chest (along the facing dir).
            // Normal depth-testing then lets the body's alpha-tested silhouette
            // OCCLUDE it — so when the camera trails behind (player faces away) the
            // sword sits in FRONT of the player on the far side and the body hides
            // its lower part, reading as a real over-the-shoulder cut instead of a
            // blade pasted on the back. When the camera faces the player, the same
            // front-of-chest push puts the sword toward the camera → fully visible.
            const rhx = sfz, rhz = -sfx // the player's RIGHT-hand direction (world; renders screen-right from behind)
            // side-offset: at REST the sword hangs OUT past the body edge (visible
            // from behind, beside the leg); during a SWING it slides back to the
            // true shoulder so the arc pivots right. Damped for a smooth hand-off.
            const sideTarget = pose ? 0.18 : 0.34
            this.avatarSideCur += (sideTarget - this.avatarSideCur) * 0.35
            const sideMag = this.avatarSideCur
            const frontMag = 0.18 // into the space in front of the chest (drives occlusion)
            const fwd = step + frontMag
            const sideX = rhx * sideMag, sideZ = rhz * sideMag
            this.avatarWeapon.position.set(
              p.x + sfx * fwd + sideX,
              bodyY + 1.02,
              p.z + sfz * fwd + sideZ
            )
            this.avatarWeapon.rotation.y = bill
            // shoulder angle from the pose (mirrored for the back view); at rest a
            // hair of idle sway. The arm is built hanging DOWN, so +shoulder swings
            // it up over the shoulder, matching swingAnim's guard≈-0.35 → cocked≈+1.5.
            const shoulderAng = pose ? pose.shoulder : GUARD_SHOULDER + Math.sin(performance.now() * 0.0018) * 0.04
            this.avatarWeapon.rotation.z = shoulderAng * hand
            // WRIST: mid-swing the target is the pose's snap; at rest it is a fixed
            // lift so the blade is carried FORWARD-AND-UP at the ready, not hanging
            // limp to the floor (which read as a sword stuck between the legs).
            // Mid-swing the wrist snaps VERBATIM (crisp strike); the idle lift is
            // damped in so settling out of a cut has no blade flick (secondary joint).
            if (pose) this.avatarWristCur = pose.wrist
            else this.avatarWristCur += (IDLE_WRIST - this.avatarWristCur) * 0.5
            this.avatarHand.rotation.z = this.avatarWristCur * hand
            // ── the swing trail: a crescent flashing along the cut path, only
            //    through the strike window, fading in and out ──
            if (this.avatarTrail) {
              // envelope peaks mid-strike (t≈0.5) and is zero outside 0.3..0.66
              const tp = pose ? pose.t : 2
              const env = tp > 0.28 && tp < 0.68 ? Math.sin(((tp - 0.28) / 0.4) * Math.PI) : 0
              this.avatarTrail.visible = env > 0.02
              if (env > 0.02) {
                ;(this.avatarTrail.material as THREE.MeshBasicMaterial).opacity = env * 1.35
                // sit the crescent over the swing centre (a little below/ahead of
                // the shoulder), billboarded, its arc rolled to face the cut. `hand`
                // mirrors it for the back-view swing; scaleX flips the crescent so
                // its leading edge points the way the blade travels.
                this.avatarTrail.position.set(
                  p.x + sfx * fwd + sideX * 0.6,
                  bodyY + 0.72,
                  p.z + sfz * fwd + sideZ * 0.6
                )
                this.avatarTrail.rotation.y = bill
                this.avatarTrail.rotation.z = (-0.4 - shoulderAng * 0.5) * hand
                this.avatarTrail.scale.x = hand
              }
            }
          } else if (this.avatarTrail) {
            this.avatarTrail.visible = false
          }
        }
        // ── the HIP SHEATH: shown when a melee weapon is EQUIPPED but not drawn.
        //    Hangs at the character's RIGHT hip (the side opposite the sword arm),
        //    tilted so the hilt sits high-back and the tip points down-forward.
        if (this.avatarSheath) {
          const showSheath = this.avatarEquippedMelee && !this.armed
          this.avatarSheath.visible = showSheath
          if (showSheath) {
            const srx = Math.cos(bill), srz = -Math.sin(bill) // screen right
            const tcx = Math.sin(bill), tcz = Math.cos(bill) // toward camera
            const hipSide = -hand // right hip: screen-left on front, screen-right on back
            const off = 0.19
            this.avatarSheath.position.set(
              p.x + srx * off * hipSide + tcx * 0.1,
              bodyY + 0.72, // belt height on the 1.55-tall avatar (0.6 hung the hilt at mid-thigh)
              p.z + srz * off * hipSide + tcz * 0.1
            )
            this.avatarSheath.rotation.y = bill
            this.avatarSheath.rotation.z = 0.32 * hipSide
          }
        }
        // ── the held BOW (ranged mode): a billboarded stave PRESENTED in front of
        //    the chest, its spritesheet frame stepped through the draw, ROLLED so
        //    the arrow points along the aim on screen (aiming away from a trailing
        //    camera → arrow rolls to point up-into-the-scene). Body occludes its
        //    lower half like the sword rig, so it reads as held in front. ──
        if (this.avatarBow) {
          const showBow = this.armed && this.avatarWeaponMode === 'ranged'
          this.avatarBow.visible = showBow
          if (showBow) {
            const prog = this.bowProgressOverride != null
              ? this.bowProgressOverride
              : this.bowStart >= 0 ? (performance.now() - this.bowStart) / BOW_MS : 2
            const shooting = prog >= 0 && prog < 1
            const bp = shooting ? bowPose(prog) : null
            const present = bp ? bp.present : BOW_READY.present
            const recoil = bp ? bp.recoil : 0
            // step the draw-cycle frame; damp `present` so ready↔draw is smooth
            const frame = this.avatarBowFrames[bowFrame(bp ? bp.draw : BOW_READY.draw)]
            if (frame && this.avatarBow.material !== frame) this.avatarBow.material = frame
            this.bowPresentCur += (present - this.bowPresentCur) * 0.4
            // Placed in SCREEN space, pulled a touch TOWARD the camera so the body
            // never fully hides it (a chest-height bow pushed along the away-facing
            // would sit behind the silhouette and vanish — the reason the sword rig
            // only reads is that it arcs up over the shoulder). Held out to the
            // bow-arm side and up at the shoulder, it reads as an archer at draw.
            const srx = Math.cos(bill), srz = -Math.sin(bill) // screen right (world)
            const tcx = Math.sin(bill), tcz = Math.cos(bill) // toward camera (world)
            const camOff = 0.28 + recoil * 0.12 // in front of the body from the camera
            const sideOff = 0.2 * hand // toward the bow-arm side
            this.avatarBow.position.set(
              p.x + srx * sideOff + tcx * camOff,
              bodyY + 1.02 + this.bowPresentCur * 0.2 - recoil * 0.05,
              p.z + srz * sideOff + tcz * camOff
            )
            this.avatarBow.rotation.y = bill
            // ROLL to the aim: aiming away from the camera → the arrow points up into
            // the scene; toward → down at the viewer; pitch tilts it with the look.
            // Recoil adds a small settle shake as the string lets go.
            const awayness = Math.cos(viewYaw - p.yaw) >= 0 ? 1 : -1
            this.avatarBow.rotation.z = awayness * (Math.PI / 2) - p.pitch * awayness * 0.7 - recoil * 0.18 * awayness
            const sc = 1 + recoil * 0.05
            this.avatarBow.scale.set(sc, sc, 1)
          }
        }
      }
    } else {
      const cp = this.cinePose
      if (cp) {
        // scripted cutscene shot — the scene owns the camera entirely
        this.camera.position.set(cp.x, cp.y, cp.z)
        this.camera.rotation.y = cp.yaw
        this.camera.rotation.x = cp.pitch
      } else {
        this.camera.position.set(p.x, eyeY, p.z)
        this.camera.rotation.y = viewYaw
        this.camera.rotation.x = p.pitch
      }
      if (this.avatarFront) this.avatarFront.visible = false
      if (this.avatarBack) this.avatarBack.visible = false
      if (this.avatarWeapon) this.avatarWeapon.visible = false
      if (this.avatarTrail) this.avatarTrail.visible = false
      if (this.avatarSheath) this.avatarSheath.visible = false
      if (this.avatarBow) this.avatarBow.visible = false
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

  /** Raycast from the camera THROUGH THE CROSSHAIR (screen centre) against the
   *  world's meshes and return the closest hit's point + object, or null. Unlike
   *  `groundAimPoint` (a flat plane), this finds the actual SURFACE under the
   *  crosshair — the wood floor, a table top, a shelf — so the housing editor can
   *  drop a carpet ON the floor (not under it) and a candle ON the table. `skip`
   *  filters out transient nodes (the green placement ghost / the held preview). */
  raycastSurface(skip?: (o: THREE.Object3D) => boolean): { x: number; y: number; z: number; ny: number; object: THREE.Object3D } | null {
    this._ray.setFromCamera(RAY_CENTER, this.camera)
    const hits = this._ray.intersectObjects(this.world.group.children, true)
    for (const h of hits) {
      if (skip && skip(h.object)) continue
      // world-space up-component of the hit face — lets the caller tell a floor /
      // table TOP (ny≈1) from a wall (ny≈0) so a floor item never sticks to a wall.
      let ny = 1
      if (h.face) ny = h.face.normal.clone().transformDirection(h.object.matrixWorld).y
      return { x: h.point.x, y: h.point.y, z: h.point.z, ny, object: h.object }
    }
    return null
  }

  /** Project a world point to screen percentages. `visible` is false when
   *  the point is behind the camera. Used for floating labels (SVM barks). */
  projectToScreen(x: number, y: number, z: number): { xPct: number; yPct: number; visible: boolean } {
    this.projectVec.set(x, y, z).project(this.camera)
    const v = this.projectVec
    return { xPct: (v.x + 1) * 50, yPct: (1 - v.y) * 50, visible: v.z < 1 }
  }

  /** Screen anchor (%) for the player's OWN floating numbers (hit / heal) — the
   *  projected CHEST of the third-person avatar so the number pops off the body.
   *  Returns null in first-person (no body on screen — the caller falls back to
   *  the HP-bar corner) or if the point is behind the camera. */
  playerScreenAnchor(): { xPct: number; yPct: number } | null {
    if (!this.thirdPerson) return null
    const p = this.player
    const s = this.projectToScreen(p.x, p.y + p.bobOffset + 1.0, p.z)
    return s.visible ? { xPct: s.xPct, yPct: s.yPct } : null
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    document.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('mousedown', this.onMouseBtnDown)
    document.removeEventListener('mouseup', this.onMouseBtnUp)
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
