import type { Aabb, ClimbZone } from './world'

/**
 * First-person character controller for the Dream Garden.
 *
 * Keyboard/mouse state is fed in by the engine (which owns the DOM
 * listeners); touch input arrives as a normalized joystick vector + look
 * deltas from the scene component. Movement is integrated per-frame with a
 * clamped dt, collisions resolve a player circle against the world's AABB
 * list (two passes so sliding along corners stays smooth).
 */

export interface MoveInput {
  forward: number // -1..1 (positive = forward)
  strafe: number // -1..1 (positive = right)
  run: boolean
  jump: boolean
  sneak?: boolean // ducked, half-speed
}

const WALK_SPEED = 4
const RUN_SPEED = 7
const ACCEL = 36
const GROUND_FRICTION = 22
const GRAVITY = 20
const JUMP_VELOCITY = 6
const CLIMB_SPEED = 2.6
const PLAYER_RADIUS = 0.38
export const EYE_HEIGHT = 1.62

export class PlayerController {
  x = 0
  y = 0 // feet height
  z = 14
  yaw = 0 // 0 = facing -Z (north)
  pitch = 0
  private vx = 0
  private vy = 0
  private vz = 0
  private onGround = true
  private bobPhase = 0
  bobOffset = 0

  /** Ground speed, used by the scene for footstep/bob cues. */
  get speed(): number {
    return Math.hypot(this.vx, this.vz)
  }

  get isOnGround(): boolean {
    return this.onGround
  }

  addLook(dx: number, dy: number): void {
    this.yaw -= dx
    this.pitch -= dy
    const maxPitch = Math.PI / 2 - 0.05
    if (this.pitch > maxPitch) this.pitch = maxPitch
    if (this.pitch < -maxPitch) this.pitch = -maxPitch
  }

  update(dt: number, input: MoveInput, colliders: Aabb[], bounds: Aabb, climbZones: ClimbZone[] = []): void {
    // ── horizontal movement (yaw-relative wish direction) ──
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    // forward = -Z rotated by yaw; right = +X rotated by yaw
    let wishX = -sin * input.forward + cos * input.strafe
    let wishZ = -cos * input.forward - sin * input.strafe
    const wishLen = Math.hypot(wishX, wishZ)
    if (wishLen > 1) {
      wishX /= wishLen
      wishZ /= wishLen
    }
    // sneaking → half walk speed (watching your step); overrides run
    const baseSpeed = input.sneak ? WALK_SPEED * 0.5 : input.run ? RUN_SPEED : WALK_SPEED
    const targetSpeed = baseSpeed * Math.min(1, wishLen)

    if (wishLen > 0.01) {
      this.vx += wishX * ACCEL * dt
      this.vz += wishZ * ACCEL * dt
      const sp = Math.hypot(this.vx, this.vz)
      if (sp > targetSpeed) {
        this.vx = (this.vx / sp) * targetSpeed
        this.vz = (this.vz / sp) * targetSpeed
      }
    } else {
      // friction
      const sp = Math.hypot(this.vx, this.vz)
      const drop = GROUND_FRICTION * dt
      const ns = Math.max(0, sp - drop)
      if (sp > 0.001) {
        this.vx = (this.vx / sp) * ns
        this.vz = (this.vz / sp) * ns
      } else {
        this.vx = 0
        this.vz = 0
      }
    }

    // ── vertical: climb a ladder if standing in a climb zone, else jump+gravity ──
    const zone = climbZones.find((c) => this.x >= c.x0 && this.x <= c.x1 && this.z >= c.z0 && this.z <= c.z1)
    if (zone) {
      // on a ladder: forward = up, back = down, idle = cling (no gravity)
      if (input.jump) { this.vy = JUMP_VELOCITY; this.onGround = false } // hop off the top
      else if (input.forward > 0.1) this.y = Math.min(zone.top, this.y + CLIMB_SPEED * dt)
      else if (input.forward < -0.1) this.y = Math.max(0, this.y - CLIMB_SPEED * dt)
      if (!input.jump) this.vy = 0
      this.onGround = this.y <= 0.001
      this.y += this.vy * dt // apply any hop-off impulse
    } else {
      if (input.jump && this.onGround) {
        this.vy = JUMP_VELOCITY
        this.onGround = false
      }
      this.vy -= GRAVITY * dt
      this.y += this.vy * dt
      if (this.y <= 0) {
        this.y = 0
        this.vy = 0
        this.onGround = true
      }
    }

    // ── integrate + collide ──
    this.x += this.vx * dt
    this.z += this.vz * dt
    this.resolveCollisions(colliders)
    // hard world bounds (inside the perimeter walls)
    this.x = Math.min(bounds.x1, Math.max(bounds.x0, this.x))
    this.z = Math.min(bounds.z1, Math.max(bounds.z0, this.z))

    // ── head bob (subtle, ground-only) ──
    const speed = this.speed
    if (this.onGround && speed > 0.5) {
      this.bobPhase += dt * (6 + speed * 1.1)
      this.bobOffset = Math.sin(this.bobPhase) * 0.045 * Math.min(1, speed / WALK_SPEED)
    } else {
      this.bobOffset *= Math.max(0, 1 - dt * 8)
    }
  }

  private resolveCollisions(colliders: Aabb[]): void {
    // player only collides below prop height while airborne we still block
    // (all colliders are full-height in the prototype)
    for (let pass = 0; pass < 2; pass++) {
      for (const c of colliders) {
        const nx = Math.min(c.x1, Math.max(c.x0, this.x))
        const nz = Math.min(c.z1, Math.max(c.z0, this.z))
        const dx = this.x - nx
        const dz = this.z - nz
        const d2 = dx * dx + dz * dz
        if (d2 >= PLAYER_RADIUS * PLAYER_RADIUS) continue
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2)
          const push = PLAYER_RADIUS - d
          this.x += (dx / d) * push
          this.z += (dz / d) * push
        } else {
          // center is inside the box — push out along the smallest penetration
          const left = this.x - c.x0
          const right = c.x1 - this.x
          const near = this.z - c.z0
          const far = c.z1 - this.z
          const m = Math.min(left, right, near, far)
          if (m === left) this.x = c.x0 - PLAYER_RADIUS
          else if (m === right) this.x = c.x1 + PLAYER_RADIUS
          else if (m === near) this.z = c.z0 - PLAYER_RADIUS
          else this.z = c.z1 + PLAYER_RADIUS
        }
      }
    }
  }
}
