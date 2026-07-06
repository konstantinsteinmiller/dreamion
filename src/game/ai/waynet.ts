/**
 * Waynet — Gothic's navigation graph. Waypoints (WP) are fixed named nodes
 * with edges; A* finds the shortest node path between them. Freepoints (FP)
 * are contextual, direction-oriented markers bound to a WP where activities
 * happen (cook, smalltalk, sit…) with occupancy so two NPCs never claim the
 * same spot (design doc "Waypoint and Freepoint Navigation Networks").
 *
 * Engine-agnostic (x/z metres); the scene feeds node coordinates in.
 */

export interface Waypoint {
  name: string
  x: number
  z: number
  edges: string[]
}

export interface Freepoint {
  name: string
  /** Prefix used to match by activity, e.g. "SMALLTALK" (design doc). */
  prefix: string
  x: number
  z: number
  /** Facing direction (radians, 0 = -Z). */
  yaw: number
  wp: string
  occupiedBy: string | null
  /** Optional doorway approach points [outside, inside] the agent walks
   *  through before the freepoint, so it enters a building by the door. */
  via?: Array<[number, number]>
}

export class Waynet {
  private wps = new Map<string, Waypoint>()
  private fps: Freepoint[] = []

  addWaypoint(name: string, x: number, z: number): void {
    if (!this.wps.has(name)) this.wps.set(name, { name, x, z, edges: [] })
  }

  /** Bidirectional edge. */
  connect(a: string, b: string): void {
    const wa = this.wps.get(a)
    const wb = this.wps.get(b)
    if (!wa || !wb) return
    if (!wa.edges.includes(b)) wa.edges.push(b)
    if (!wb.edges.includes(a)) wb.edges.push(a)
  }

  /** Auto-chain a sequence of waypoints (name, x, z) into a connected path. */
  addChain(nodes: Array<[string, number, number]>): void {
    for (const [name, x, z] of nodes) this.addWaypoint(name, x, z)
    for (let i = 0; i < nodes.length - 1; i++) this.connect(nodes[i]![0], nodes[i + 1]![0])
  }

  waypoint(name: string): Waypoint | undefined {
    return this.wps.get(name)
  }

  addFreepoint(name: string, prefix: string, x: number, z: number, yaw: number, wp: string, via?: Array<[number, number]>): void {
    this.fps.push({ name, prefix, x, z, yaw, wp, occupiedBy: null, via })
  }

  /** Nearest waypoint to a world position (A* start/end anchoring). */
  nearestWaypoint(x: number, z: number): Waypoint | undefined {
    let best: Waypoint | undefined
    let bestD = Infinity
    for (const wp of this.wps.values()) {
      const d = (wp.x - x) ** 2 + (wp.z - z) ** 2
      if (d < bestD) { bestD = d; best = wp }
    }
    return best
  }

  /**
   * Claim a free freepoint of `prefix` near `wp` for `agentId` (design doc:
   * NPC checks its visual radius for a matching FP, claims a vacant one,
   * else waits at the WP). Returns the claimed FP or null.
   */
  claimFreepoint(prefix: string, wp: string, agentId: string): Freepoint | null {
    // release any FP this agent already holds
    this.releaseFreepoints(agentId)
    const matches = this.fps.filter((f) => f.prefix === prefix && f.wp === wp && f.occupiedBy === null)
    const fp = matches[0]
    if (!fp) return null
    fp.occupiedBy = agentId
    return fp
  }

  releaseFreepoints(agentId: string): void {
    for (const f of this.fps) if (f.occupiedBy === agentId) f.occupiedBy = null
  }

  /** A* over the waypoint graph. Returns a list of waypoints (start→goal) or
   *  null if unreachable. */
  findPath(startName: string, goalName: string): Waypoint[] | null {
    const start = this.wps.get(startName)
    const goal = this.wps.get(goalName)
    if (!start || !goal) return null
    if (start === goal) return [start]

    const h = (n: Waypoint): number => Math.hypot(n.x - goal.x, n.z - goal.z)
    const open = new Set<string>([startName])
    const cameFrom = new Map<string, string>()
    const gScore = new Map<string, number>([[startName, 0]])
    const fScore = new Map<string, number>([[startName, h(start)]])

    while (open.size > 0) {
      // node in open with lowest fScore
      let current = ''
      let bestF = Infinity
      for (const name of open) {
        const f = fScore.get(name) ?? Infinity
        if (f < bestF) { bestF = f; current = name }
      }
      if (current === goalName) {
        const path: Waypoint[] = []
        let n: string | undefined = current
        while (n) {
          path.unshift(this.wps.get(n)!)
          n = cameFrom.get(n)
        }
        return path
      }
      open.delete(current)
      const cur = this.wps.get(current)!
      for (const nb of cur.edges) {
        const nbNode = this.wps.get(nb)!
        const tentative = (gScore.get(current) ?? Infinity) + Math.hypot(nbNode.x - cur.x, nbNode.z - cur.z)
        if (tentative < (gScore.get(nb) ?? Infinity)) {
          cameFrom.set(nb, current)
          gScore.set(nb, tentative)
          fScore.set(nb, tentative + h(nbNode))
          open.add(nb)
        }
      }
    }
    return null
  }

  /** Full world-space path from an arbitrary position to a target waypoint. */
  pathTo(fromX: number, fromZ: number, goalWp: string): Waypoint[] | null {
    const start = this.nearestWaypoint(fromX, fromZ)
    if (!start) return null
    return this.findPath(start.name, goalWp)
  }
}
