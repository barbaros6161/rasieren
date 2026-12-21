import { create } from 'zustand'
import type { GameId } from '../core/engine/types.ts'
import { play, setVolumes } from '../core/audio/audio.ts'
import { listProfiles, PlayError, topUp, updateProfile } from '../core/rounds/service.ts'
import { db, type Profile, type Settings } from '../core/storage/db.ts'

export interface Toast {
  id: number
  text: string
  tone: 'info' | 'win' | 'error'
}

interface AppState {
  ready: boolean
  profiles: Profile[]
  profile: Profile | null
  /** Gutgeschriebene Auszahlungen, deren Animation noch läuft */
  held: number
  toasts: Toast[]
  topUpOpen: boolean
  /** Läuft auf dem sichtbaren Spielbildschirm gerade eine Runde oder Serie? */
  playing: boolean
  announcement: string
}

export const useApp = create<AppState>(() => ({
  ready: false,
  profiles: [],
  profile: null,
  held: 0,
  toasts: [],
  topUpOpen: false,
  playing: false,
  announcement: '',
}))

const set = useApp.setState
const get = useApp.getState

const applySound = (s: Settings): void => setVolumes({ effects: s.sound ? s.effects : 0, music: s.sound && s.music ? s.musicVolume : 0 })

export async function initApp(): Promise<void> {
  const profiles = await listProfiles()
  const activeId = await (await db()).get('meta', 'activeProfile')
  const profile = profiles.find((p) => p.id === activeId) ?? null
  if (profile) applySound(profile.settings)
  set({ ready: true, profiles, profile })
}

export async function refreshProfiles(): Promise<void> {
  const profiles = await listProfiles()
  const id = get().profile?.id
  set({ profiles, profile: profiles.find((p) => p.id === id) ?? null })
}

export async function activateProfile(profile: Profile | null): Promise<void> {
  await (await db()).put('meta', profile?.id ?? null, 'activeProfile')
  if (profile) applySound(profile.settings)
  set({ profile, held: 0, topUpOpen: false })
}

/** Übernimmt den gespeicherten Stand nach einer Buchung, sofern das Profil noch aktiv ist */
export function syncProfile(profile: Profile): void {
  if (get().profile?.id === profile.id) set({ profile })
}

/** Hält eine Auszahlung in der Anzeige zurück, bis die Animation fertig ist */
export function holdPayout(amount: number): () => void {
  if (amount <= 0) return () => undefined
  const owner = get().profile?.id
  set((s) => ({ held: s.held + amount }))
  let released = false
  return () => {
    if (released) return
    released = true
    if (get().profile?.id === owner) set((s) => ({ held: Math.max(0, s.held - amount) }))
  }
}

let toastId = 0
export function toast(text: string, tone: Toast['tone'] = 'info'): void {
  const id = ++toastId
  set((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text), { id, text, tone }].slice(-3) }))
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4200)
}

export function showError(error: unknown): void {
  if (error instanceof PlayError) {
    toast(error.message, 'error')
    if (error.code === 'balance') set({ topUpOpen: true })
    return
  }
  console.error(error)
  toast('Das hat nicht geklappt. Dein Guthaben ist unverändert.', 'error')
}

/** Für Vorleseprogramme */
export const announce = (text: string): void => set({ announcement: text })

export async function changeSettings(change: Partial<Settings>): Promise<void> {
  const profile = get().profile
  if (!profile) return
  const settings = { ...profile.settings, ...change }
  set({ profile: { ...profile, settings } })
  applySound(settings)
  syncProfile(await updateProfile(profile.id, { settings }))
}

export async function toggleFavorite(id: GameId): Promise<void> {
  const profile = get().profile
  if (!profile) return
  const favorites = profile.favorites.includes(id) ? profile.favorites.filter((g) => g !== id) : [...profile.favorites, id]
  syncProfile(await updateProfile(profile.id, { favorites }))
}

/** Spielgeld hinzufügen. Gibt den tatsächlich gutgeschriebenen Betrag zurück. */
export async function addCoins(amount: number): Promise<number> {
  const profile = get().profile
  if (!profile) return 0
  const { profile: next, credited } = await topUp(profile.id, amount)
  syncProfile(next)
  if (credited > 0) play('topup')
  if (credited < amount) toast(credited === 0 ? 'Das Höchstguthaben ist erreicht.' : 'Nur bis zum Höchstguthaben gutgeschrieben.', 'info')
  return credited
}

export const openTopUp = (open: boolean): void => set({ topUpOpen: open })
export const setPlaying = (playing: boolean): void => set({ playing })
export const useSettings = (): Settings => useApp((s) => s.profile!.settings)
export const useBalance = (): number => useApp((s) => (s.profile?.balance ?? 0) - s.held)
