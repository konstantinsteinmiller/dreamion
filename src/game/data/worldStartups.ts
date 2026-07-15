import { registerGlobalStartup, registerWorldStartup } from '@/game/systems/worldStartup'

/**
 * World STARTUP scripts — this project's `Startup.d`.
 *
 * Modelled on Gothic 2's `Scripts/Content/Story/Startup.d`, where each level has
 * a `STARTUP_<Level>` (runs on first entry) and `INIT_<Level>` (runs every
 * entry) that spawn NPCs/monsters, insert items and wire scripted events.
 *
 * Here every hook runs EVERY time the player enters the world; branch on
 * `ctx.firstVisit` for the one-shot (STARTUP) behaviour. Add spawns / events /
 * routine changes below — this is the single place to script per-world content.
 *
 * Importing this module registers the hooks; `main.ts` imports it once at boot.
 */

// ── GLOBAL — runs for every world before its own hook (Gothic STARTUP_GLOBAL) ──
registerGlobalStartup((ctx) => {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.info(`[startup] enter "${ctx.worldId}"${ctx.variant != null ? ` (${ctx.variant})` : ''} · visit #${ctx.visitCount}${ctx.firstVisit ? ' · FIRST' : ''}`)
  }
})

// ── Dreamis (the harbour town) ────────────────────────────────────────────────
registerWorldStartup('dreamis', (ctx) => {
  // First-ever arrival in town: mark it, so other systems / future scripts can
  // gate a one-time welcome, tutorial hint or intro cutscene off this flag.
  if (ctx.firstVisit) ctx.setFlag('dreamis_arrived', 1)

  // Example (left inert by default): reassign an NPC's routine after dark.
  //   if (ctx.clockHour >= 22 || ctx.clockHour < 6) {
  //     ctx.setRoutine?.('town-citizen-3', [{ hour: 0, state: 'ZS_Sleep', wp: 'BED_3' }])
  //   }
})

// ── Dungeon (per floor) ───────────────────────────────────────────────────────
registerWorldStartup('dungeon', (ctx) => {
  const floor = Number(ctx.variant) || 1

  // Scripted "welcoming committee": the FIRST time the player ever reaches a
  // given floor, a lone floor-appropriate sentinel is waiting a few metres up
  // the entry corridor. One-shot per floor (persisted flag), so it never turns
  // into a farm and never touches the balance of repeat runs.
  const greeted = `dungeon_f${floor}_sentinel`
  if (ctx.firstVisit && ctx.getFlag(greeted) === 0) {
    ctx.setFlag(greeted, 1)
    const kind = floor >= 8 ? 'iceWolf' : floor >= 5 ? 'hellhound' : floor >= 3 ? 'stalker' : floor >= 2 ? 'warg' : 'crawler'
    const at = ctx.spawnAhead?.(9)
    if (at) ctx.spawnMonster?.(kind, at.x, at.z, { id: `startup-sentinel-f${floor}` })
  }
})

// ── Challenge (guild rank-up trials) ──────────────────────────────────────────
registerWorldStartup('challenge', (ctx) => {
  // Trials are already fully populated by the challenge builder; the hook is
  // here so scripted twists (reinforcements, a taunt bark) can be added later.
  void ctx
})

// ── Gauntlet (dev/QA feature test scene) ──────────────────────────────────────
registerWorldStartup('gauntlet', (ctx) => {
  void ctx
})
