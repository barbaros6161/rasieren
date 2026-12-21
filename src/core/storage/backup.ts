import { LIMITS } from '../../config/limits.ts'
import { randomHex, sha256Hex } from '../fairness/stream.ts'
import { cleanName, PlayError, removeProfileData } from '../rounds/service.ts'
import { DEFAULT_SETTINGS, db, localDate, profileRange, writeTx, type DailyStat, type LedgerEntry, type Profile, type Round, type SeedPair, type Streak } from './db.ts'

export const BACKUP_FORMAT = 'rasieren-profil'
export const BACKUP_VERSION = 1

export interface BackupData {
  profile: Profile
  ledger: LedgerEntry[]
  rounds: Round[]
  seeds: SeedPair[]
  dailyStats: DailyStat[]
  streaks: Streak[]
}
interface BackupFile {
  format: string
  version: number
  exportedAt: number
  checksum: string
  data: BackupData
}

export async function exportProfile(profileId: string, now = Date.now()): Promise<{ filename: string; json: string }> {
  const tx = (await db()).transaction(['profiles', 'ledger', 'rounds', 'seeds', 'dailyStats', 'streaks'])
  const range = profileRange(profileId)
  const [profile, ledger, rounds, seeds, dailyStats, streaks] = await Promise.all([
    tx.objectStore('profiles').get(profileId),
    tx.objectStore('ledger').index('byProfile').getAll(range),
    tx.objectStore('rounds').index('byProfile').getAll(range),
    tx.objectStore('seeds').index('byProfile').getAll(range),
    tx.objectStore('dailyStats').index('byProfile').getAll(profileId),
    tx.objectStore('streaks').index('byProfile').getAll(profileId),
  ])
  if (!profile) throw new PlayError('missing', 'Das Profil wurde nicht gefunden.')
  const data: BackupData = { profile, ledger, rounds, seeds, dailyStats, streaks }
  const file: BackupFile = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now, checksum: sha256Hex(JSON.stringify(data)), data }
  const safe = profile.name.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '') || 'profil'
  return { filename: `rasieren-${safe}-${localDate(now)}.json`, json: JSON.stringify(file) }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown): v is number => Number.isSafeInteger(v)
const isText = (v: unknown): v is string => typeof v === 'string'
const broken = (): PlayError => new PlayError('rule', 'Diese Datei ist beschädigt oder kein Spielstand von rasieren. Es wurde nichts geändert.')

/** Prüft Aufbau, Version, Prüfsumme und die Geldregel, bevor irgendetwas gespeichert wird */
export function parseBackup(json: string): BackupData {
  let file: unknown
  try {
    file = JSON.parse(json)
  } catch {
    throw broken()
  }
  if (!isObject(file) || file.format !== BACKUP_FORMAT || !isObject(file.data)) throw broken()
  if (!isInt(file.version) || file.version > BACKUP_VERSION)
    throw new PlayError('rule', 'Diese Datei stammt aus einer neueren Version. Aktualisiere zuerst die App.')
  if (file.checksum !== sha256Hex(JSON.stringify(file.data))) throw broken()
  const { profile, ledger, rounds, seeds, dailyStats, streaks } = file.data
  if (!isObject(profile) || ![ledger, rounds, seeds, dailyStats, streaks].every((x) => Array.isArray(x) && x.every(isObject))) throw broken()
  const p = profile as unknown as Profile
  const name = isText(p.name) ? cleanName(p.name) : ''
  if (!isText(p.id) || name === '' || [...name].length > LIMITS.maxNameLength) throw broken()
  if (![p.balance, p.prunedSum, p.doneRounds, p.createdAt, p.avatar].every(isInt) || p.balance < 0 || p.balance > LIMITS.maxBalance) throw broken()
  if (!isObject(p.settings) || !Array.isArray(p.favorites) || !Array.isArray(p.recent)) throw broken()
  const data = file.data as unknown as BackupData
  const seedIds = new Set(data.seeds.map((s) => s.id))
  const roundIds = new Set(data.rounds.map((r) => r.id))
  const ok =
    data.seeds.length > 0 &&
    data.seeds.every((s) => isInt(s.id) && isText(s.serverSeed) && isText(s.clientSeed) && isInt(s.nextNonce) && s.serverHash === sha256Hex(s.serverSeed)) &&
    data.rounds.every((r) => isInt(r.id) && isText(r.gameId) && isInt(r.stake) && isInt(r.payout) && isInt(r.nonce) && seedIds.has(r.seedId) && Array.isArray(r.actions) && (r.status === 'open' || r.status === 'done')) &&
    data.ledger.every((e) => isInt(e.id) && isInt(e.amount) && isInt(e.balanceAfter) && (e.roundId === undefined || roundIds.has(e.roundId))) &&
    data.dailyStats.every((d) => isText(d.date) && isText(d.gameId) && isInt(d.rounds) && isInt(d.wagered) && isInt(d.paid)) &&
    data.streaks.every((s) => isText(s.gameId) && isInt(s.maxWin) && isInt(s.maxLoss))
  if (!ok) throw broken()
  if (data.ledger.reduce((a, e) => a + e.amount, p.prunedSum) !== p.balance) throw broken()
  p.settings = { ...DEFAULT_SETTINGS, ...p.settings }
  p.name = name
  return data
}

/** Nächster freier Name: "Mia" → "Mia 2" */
export function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(name.toLowerCase())) return name
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`
    const next = [...name].slice(0, LIMITS.maxNameLength - suffix.length).join('').trimEnd() + suffix
    if (!used.has(next.toLowerCase())) return next
  }
}

/** Spielt einen geprüften Spielstand ein. Alles oder nichts. */
export async function importProfile(data: BackupData, mode: 'replace' | 'new', nameInput?: string): Promise<Profile> {
  return writeTx(async (tx) => {
    const store = tx.objectStore('profiles')
    const all = await store.getAll()
    const exists = all.some((p) => p.id === data.profile.id)
    const replacing = mode === 'replace' && exists
    const others = replacing ? all.filter((p) => p.id !== data.profile.id) : all
    if (!replacing && all.length >= LIMITS.maxProfiles) throw new PlayError('rule', 'Es gibt schon 10 Profile. Lösche zuerst eines.')
    const name = cleanName(nameInput ?? data.profile.name)
    if (name === '' || [...name].length > LIMITS.maxNameLength) throw new PlayError('rule', 'Der Name braucht 1 bis 20 Zeichen.')
    if (others.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new PlayError('rule', 'Diesen Namen gibt es schon.')
    if (replacing) await removeProfileData(tx, data.profile.id)

    const profile: Profile = { ...data.profile, id: mode === 'new' && exists ? randomHex(16) : data.profile.id, name }
    await store.put(profile)
    // Alle laufenden Nummern werden neu vergeben und die Verweise mitgezogen
    const byId = <T extends { id?: number }>(list: T[]): T[] => [...list].sort((a, b) => a.id! - b.id!)
    const seedIds = new Map<number, number>()
    for (const { id, ...seed } of byId(data.seeds)) seedIds.set(id!, await tx.objectStore('seeds').add({ ...seed, profileId: profile.id }))
    const roundIds = new Map<number, number>()
    for (const { id, ...round } of byId(data.rounds))
      roundIds.set(id!, await tx.objectStore('rounds').add({ ...round, profileId: profile.id, seedId: seedIds.get(round.seedId)! }))
    for (const { id: _id, ...entry } of byId(data.ledger)) {
      const next: LedgerEntry = { ...entry, profileId: profile.id }
      if (entry.roundId !== undefined) next.roundId = roundIds.get(entry.roundId)!
      await tx.objectStore('ledger').add(next)
    }
    for (const day of data.dailyStats) await tx.objectStore('dailyStats').put({ ...day, profileId: profile.id })
    for (const streak of data.streaks) await tx.objectStore('streaks').put({ ...streak, profileId: profile.id })
    return profile
  })
}
