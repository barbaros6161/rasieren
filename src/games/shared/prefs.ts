import { create } from 'zustand'
import type { GameId } from '../../core/engine/types.ts'
import { DEFAULT_AUTO, type AutoConfig } from '../../core/autobet/autobet.ts'

/** Zuletzt gewählter Einsatz und Optionen je Profil und Spiel. Reine Bequemlichkeit, deshalb nicht in der Datenbank. */
interface Prefs {
  stake: Record<string, number>
  options: Record<string, unknown>
  auto: Record<string, AutoConfig>
}
const STORE = 'rasieren-auswahl'
const EMPTY: Prefs = { stake: {}, options: {}, auto: {} }

function load(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Prefs> | null
    return { ...EMPTY, ...saved }
  } catch {
    return EMPTY
  }
}

export const usePrefs = create<Prefs>(load)

/**
 * Laufende Serien ändern den Einsatz. Dauerhaft gespeichert bleibt dabei der Stand vom Anfang,
 * damit nach einem Neuladen nicht der hochgesetzte Einsatz im Feld steht.
 */
const held = new Map<string, { stake: number | undefined; options: unknown }>()
export const holdPrefs = (key: string): void => {
  const s = usePrefs.getState()
  held.set(key, { stake: s.stake[key], options: s.options[key] })
}
export const releasePrefs = (key: string): void => void held.delete(key)
const lasting = (s: Prefs): Prefs => {
  if (held.size === 0) return s
  const out: Prefs = { ...s, stake: { ...s.stake }, options: { ...s.options } }
  for (const [key, before] of held) {
    if (before.stake === undefined) delete out.stake[key]
    else out.stake[key] = before.stake
    if (before.options === undefined) delete out.options[key]
    else out.options[key] = before.options
  }
  return out
}

let timer: ReturnType<typeof setTimeout> | undefined
usePrefs.subscribe((s) => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(lasting(s)))
    } catch {
      // Voller oder gesperrter Speicher: Die Auswahl gilt dann nur bis zum Schließen
    }
  }, 300)
})

export const prefKey = (profileId: string, id: GameId): string => `${profileId}:${id}`
export const DEFAULT_STAKE = 1_000

export const readStake = (key: string): number => usePrefs.getState().stake[key] ?? DEFAULT_STAKE
export const writeStake = (key: string, stake: number): void => usePrefs.setState((s) => ({ stake: { ...s.stake, [key]: stake } }))
export const writeOptions = (key: string, options: unknown): void => usePrefs.setState((s) => ({ options: { ...s.options, [key]: options } }))
export const readAuto = (key: string): AutoConfig => usePrefs.getState().auto[key] ?? DEFAULT_AUTO
export const writeAuto = (key: string, auto: AutoConfig): void => usePrefs.setState((s) => ({ auto: { ...s.auto, [key]: auto } }))

/** Entfernt alles zu einem gelöschten Profil */
export function forgetPrefs(profileId: string): void {
  const keep = <T,>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${profileId}:`)))
  usePrefs.setState((s) => ({ stake: keep(s.stake), options: keep(s.options), auto: keep(s.auto) }))
}
