import { create } from 'zustand'
import type { GameId } from '../../core/engine/types.ts'
import { DEFAULT_AUTO, type AutoConfig } from '../../core/autobet/autobet.ts'

/** Einsatz und Optionen je Profil und Spiel, solange die App offen ist */
interface Prefs {
  stake: Record<string, number>
  options: Record<string, unknown>
  auto: Record<string, AutoConfig>
}
export const usePrefs = create<Prefs>(() => ({ stake: {}, options: {}, auto: {} }))

export const prefKey = (profileId: string, id: GameId): string => `${profileId}:${id}`
export const DEFAULT_STAKE = 1_000

export const readStake = (key: string): number => usePrefs.getState().stake[key] ?? DEFAULT_STAKE
export const writeStake = (key: string, stake: number): void => usePrefs.setState((s) => ({ stake: { ...s.stake, [key]: stake } }))
export const writeOptions = (key: string, options: unknown): void => usePrefs.setState((s) => ({ options: { ...s.options, [key]: options } }))
export const readAuto = (key: string): AutoConfig => usePrefs.getState().auto[key] ?? DEFAULT_AUTO
export const writeAuto = (key: string, auto: AutoConfig): void => usePrefs.setState((s) => ({ auto: { ...s.auto, [key]: auto } }))
