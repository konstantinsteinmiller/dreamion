import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_CRIME_KEY } from '@/keys'
import { isNight } from '../clock'
import { goldCount, addGold } from './inventory'

/**
 * Crime, ownership & justice — the TS port of Gothic's crime system (design
 * doc "Crime, Social Justice, and Faction Punishment Systems").
 *
 * Three infraction tiers — Theft (looting an owned item/chest while seen),
 * Assault (striking a non-hostile NPC), Murder (a fatal blow on a downed
 * human) — are logged in a per-faction crime registry ONLY when a witness
 * perceives them. Detection uses the witness's visual cone (15 m in
 * daylight, halved at night and while the player sneaks) OR an auditory
 * radius. A logged crime turns the faction's guards hostile; the player
 * clears it by paying the authority a fine (Theft 100-250, Assault 500,
 * Murder 1000). Some crimes never clear (permanent lockouts).
 */

export type CrimeKind = 'theft' | 'assault' | 'murder'

export const FINE: Record<CrimeKind, number> = {
  theft: 150, // 100-250 by stolen value; flat mid here
  assault: 500,
  murder: 1000
}

interface FactionCrime {
  theft: number
  assault: number
  murder: number
  hostile: boolean
  /** Permanent lockout — a fine can never clear it (killed a key NPC etc.). */
  lockout: boolean
}

type CrimeStore = Record<string, FactionCrime>

const emptyFaction = (): FactionCrime => ({ theft: 0, assault: 0, murder: 0, hostile: false, lockout: false })

const load = (): CrimeStore => {
  const raw = getState<CrimeStore>(G2_CRIME_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}

export const crimeStore = ref<CrimeStore>(load())
const persist = (): void => setState(G2_CRIME_KEY, crimeStore.value)

const faction = (id: string): FactionCrime => {
  if (!crimeStore.value[id]) {
    crimeStore.value = { ...crimeStore.value, [id]: emptyFaction() }
  }
  return crimeStore.value[id]!
}

export const isFactionHostile = (id: string): boolean => crimeStore.value[id]?.hostile ?? false

/** Total unpaid fine for a faction. */
export const factionFine = (id: string): number => {
  const f = crimeStore.value[id]
  if (!f) return 0
  return f.theft * FINE.theft + f.assault * FINE.assault + f.murder * FINE.murder
}

export const anyHostile = computed(() => Object.values(crimeStore.value).some((f) => f.hostile))

/**
 * Witness check — returns true when a witness at (wx,wz) facing `wyaw`
 * perceives the player at (px,pz). Visual: within the (night/sneak-reduced)
 * cone range and inside a ~50° forward cone; auditory: within a smaller
 * radius regardless of facing (loud actions).
 */
export const witnesses = (
  wx: number, wz: number, wyaw: number,
  px: number, pz: number,
  opts: { sneaking?: boolean; loud?: boolean } = {}
): boolean => {
  const dx = px - wx
  const dz = pz - wz
  const dist = Math.hypot(dx, dz)
  // auditory (running/jumping nearby)
  if (opts.loud && dist <= 6) return true
  let sight = 15
  if (isNight()) sight *= 0.5
  if (opts.sneaking) sight *= 0.5
  if (dist > sight) return false
  if (dist < 1) return true
  const fx = -Math.sin(wyaw)
  const fz = -Math.cos(wyaw)
  const cos = (dx * fx + dz * fz) / dist
  return cos >= Math.cos((50 * Math.PI) / 180)
}

/** Log a crime against a faction (call only after a witness check passed). */
export const reportCrime = (factionId: string, kind: CrimeKind, permanent = false): void => {
  const f = faction(factionId)
  crimeStore.value = {
    ...crimeStore.value,
    [factionId]: { ...f, [kind]: f[kind] + 1, hostile: true, lockout: f.lockout || permanent }
  }
  persist()
}

export type PayResult =
  | { ok: true; paid: number }
  | { ok: false; reason: 'noCrime' | 'lockout' | 'noGold' }

/** Pay off a faction's fine — clears the registry + calms the guards. */
export const payFine = (factionId: string): PayResult => {
  const f = crimeStore.value[factionId]
  if (!f || (!f.theft && !f.assault && !f.murder)) return { ok: false, reason: 'noCrime' }
  if (f.lockout) return { ok: false, reason: 'lockout' }
  const fine = factionFine(factionId)
  if (goldCount.value < fine) return { ok: false, reason: 'noGold' }
  addGold(-fine)
  crimeStore.value = { ...crimeStore.value, [factionId]: emptyFaction() }
  persist()
  return { ok: true, paid: fine }
}

export const reloadCrime = (): void => { crimeStore.value = load() }

/** Test/debug helper. */
export const __resetCrime = (): void => {
  crimeStore.value = {}
  persist()
}
