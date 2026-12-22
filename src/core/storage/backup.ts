import { LIMITS } from '../../config/limits.ts'
import { randomHex, sha256Hex } from '../fairness/stream.ts'
import { ENGINES } from '../../games/engines.ts'
import { AVATAR_COUNT } from '../../config/brand.ts'
import { cleanName, isClientSeed, PlayError, removeProfileData, replay, Writes } from '../rounds/service.ts'
import { DEFAULT_SETTINGS, db, localDate, profileRange, writeTx, type DailyStat, type LedgerEntry, type LedgerType, type Profile, type Round, type SeedPair, type Streak } from './db.ts'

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
/** Ganzzahl ab 0: Zeitpunkte, Anzahlen, Beträge */
const isCount = (v: unknown): v is number => isInt(v) && v >= 0
const isGame = (v: unknown): boolean => isText(v) && Object.hasOwn(ENGINES, v)
const LEDGER_TYPES: readonly LedgerType[] = ['start', 'topup', 'stake', 'payout', 'reset']
const unique = (values: readonly unknown[]): boolean => new Set(values).size === values.length

function checkRound(r: Round): boolean {
  if (!isInt(r.id) || !isGame(r.gameId) || !Array.isArray(r.actions) || (r.status !== 'open' && r.status !== 'done')) return false
  if (![r.time, r.stake, r.payout, r.multiplier, r.nonce].every(isCount)) return false
  if (!isInt(r.baseStake) || r.baseStake < LIMITS.minStake || r.baseStake > LIMITS.maxStake || r.stake < r.baseStake) return false
  if (r.credited !== undefined && (!isCount(r.credited) || r.credited > r.payout)) return false
  if (r.startedAt !== undefined && !isCount(r.startedAt)) return false
  if (r.status === 'done' ? !isCount(r.finishedAt) : r.payout !== 0) return false
  const engine = ENGINES[r.gameId]
  return isInt(r.rulesVersion) && r.rulesVersion >= 1 && r.rulesVersion <= engine.rulesVersion && isObject(r.options) && engine.validate(r.options as never) === null
}

function checkSeeds(seeds: SeedPair[], rounds: Round[]): boolean {
  const newest = Math.max(...seeds.map((s) => s.id!))
  const used = new Map<number, number[]>(seeds.map((s) => [s.id!, []]))
  for (const r of rounds) {
    if (!used.has(r.seedId)) return false
    used.get(r.seedId)!.push(r.nonce)
  }
  // Nur das neueste Paar ist noch verdeckt, und keine Runde teilt sich ihren Zufall mit einer anderen
  return seeds.every((s) => {
    const nonces = used.get(s.id!)!
    return (
      isText(s.serverSeed) && /^[0-9a-f]{64}$/.test(s.serverSeed) && s.serverHash === sha256Hex(s.serverSeed) && isText(s.clientSeed) && isClientSeed(s.clientSeed) &&
      isCount(s.createdAt) && isCount(s.nextNonce) && (s.id === newest ? s.revealedAt === undefined : isCount(s.revealedAt)) && unique(nonces) && nonces.every((n) => n < s.nextNonce)
    )
  })
}

function checkSettings(settings: Record<string, unknown>): boolean {
  return Object.entries(DEFAULT_SETTINGS).every(([key, standard]) => {
    const value = settings[key]
    if (value === undefined) return true
    return typeof standard === 'number' ? typeof value === 'number' && value >= 0 && value <= 1 : typeof value === 'boolean'
  })
}

function checkData({ profile: p, ledger, rounds, seeds, dailyStats, streaks }: BackupData): boolean {
  if (![p.prunedSum, p.avatar].every(isInt) || ![p.balance, p.doneRounds, p.createdAt].every(isCount) || p.balance > LIMITS.maxBalance || p.avatar < 0 || p.avatar >= AVATAR_COUNT) return false
  if (!checkSettings(p.settings as unknown as Record<string, unknown>) || !p.favorites.every(isGame) || !p.recent.every(isGame)) return false
  if (seeds.length === 0 || ![seeds, rounds, ledger].every((list) => list.every((x) => isInt(x.id)) && unique(list.map((x) => x.id)))) return false
  if (!rounds.every(checkRound) || !checkSeeds(seeds, rounds)) return false
  const open = rounds.filter((r) => r.status === 'open')
  if (!unique(open.map((r) => r.gameId))) return false
  // Eine offene Runde muss sich fortsetzen lassen. Passt etwas nicht, wirft die Spiellogik.
  for (const r of open) {
    const engine = ENGINES[r.gameId]
    if (engine.isFinished(replay(engine, r as never, seeds.find((s) => s.id === r.seedId)!).state)) return false
  }
  const roundIds = new Set(rounds.map((r) => r.id))
  if (!ledger.every((e) => LEDGER_TYPES.includes(e.type) && isCount(e.time) && isInt(e.amount) && isCount(e.balanceAfter) && (e.gameId === undefined || isGame(e.gameId)) && (e.roundId === undefined || roundIds.has(e.roundId)))) return false
  const last = ledger.reduce<LedgerEntry | null>((a, e) => (a === null || e.id! > a.id! ? e : a), null)
  if (last === null || last.balanceAfter !== p.balance || ledger.reduce((a, e) => a + e.amount, p.prunedSum) !== p.balance) return false
  return (
    dailyStats.every((d) => isText(d.date) && /^\d{4}-\d\d-\d\d$/.test(d.date) && isGame(d.gameId) && [d.rounds, d.wagered, d.paid, d.maxMultiplier].every(isCount) && isInt(d.maxWin)) &&
    streaks.every((s) => (s.gameId === 'alle' || isGame(s.gameId)) && [s.currentWin, s.currentLoss, s.maxWin, s.maxLoss].every(isCount))
  )
}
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
  if (!isInt(file.version) || file.version < 1) throw broken()
  if (file.version > BACKUP_VERSION)
    throw new PlayError('rule', 'Diese Datei stammt aus einer neueren Version. Aktualisiere zuerst die App.')
  if (file.checksum !== sha256Hex(JSON.stringify(file.data))) throw broken()
  const { profile, ledger, rounds, seeds, dailyStats, streaks } = file.data
  if (!isObject(profile) || ![ledger, rounds, seeds, dailyStats, streaks].every((x) => Array.isArray(x) && x.every(isObject))) throw broken()
  const p = profile as unknown as Profile
  const name = isText(p.name) ? cleanName(p.name) : ''
  if (!isText(p.id) || name === '' || [...name].length > LIMITS.maxNameLength) throw broken()
  if (!isObject(p.settings) || !Array.isArray(p.favorites) || !Array.isArray(p.recent)) throw broken()
  const data = file.data as unknown as BackupData
  let ok = false
  try {
    ok = checkData(data)
  } catch {
    // Unpassende Optionen oder Aktionen lassen die Spiellogik werfen
  }
  if (!ok) throw broken()
  p.doneRounds = data.rounds.filter((r) => r.status === 'done').length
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
    const writes = new Writes()
    writes.add(store.put(profile))
    // Alle laufenden Nummern werden neu vergeben und die Verweise mitgezogen. Die Aufträge laufen
    // gemeinsam, bei 10.000 Runden dauert das sonst viele Sekunden. Ihre Reihenfolge bleibt erhalten.
    const byId = <T extends { id?: number }>(list: T[]): T[] => [...list].sort((a, b) => a.id! - b.id!)
    const renumber = async <T extends { id?: number }>(list: T[], add: (entry: Omit<T, 'id'>) => Promise<number>): Promise<Map<number, number>> => {
      const sorted = byId(list)
      const ids = await Promise.all(sorted.map(({ id: _id, ...entry }) => add(entry)))
      return new Map(sorted.map((entry, i) => [entry.id!, ids[i]!]))
    }
    const seedIds = await renumber(data.seeds, (seed) => tx.objectStore('seeds').add({ ...seed, profileId: profile.id }))
    const roundIds = await renumber(data.rounds, (round) => tx.objectStore('rounds').add({ ...round, profileId: profile.id, seedId: seedIds.get(round.seedId)! }))
    for (const { id: _id, ...entry } of byId(data.ledger)) {
      const next: LedgerEntry = { ...entry, profileId: profile.id }
      if (entry.roundId !== undefined) next.roundId = roundIds.get(entry.roundId)!
      writes.add(tx.objectStore('ledger').add(next))
    }
    for (const day of data.dailyStats) writes.add(tx.objectStore('dailyStats').put({ ...day, profileId: profile.id }))
    for (const streak of data.streaks) writes.add(tx.objectStore('streaks').put({ ...streak, profileId: profile.id }))
    await writes.done()
    return profile
  })
}
