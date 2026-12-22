import { BRAND } from '../../config/brand.ts'
import { LIMITS } from '../../config/limits.ts'
import { RuleError, type GameEngine, type GameId } from '../engine/types.ts'
import { FairStream, randomHex, sha256Hex } from '../fairness/stream.ts'
import { effectiveMult, formatAmount } from '../money/money.ts'
import {
  DEFAULT_SETTINGS, db, localDate, profileRange, writeTx,
  type LedgerEntry, type LedgerType, type Profile, type Round, type Schema, type SeedPair, type Streak, type WriteTx,
} from '../storage/db.ts'

/** Fehler, die als Hinweis beim Spieler landen */
export class PlayError extends Error {
  readonly code: 'balance' | 'stake' | 'open-round' | 'rule' | 'missing'
  constructor(code: PlayError['code'], message: string) {
    super(message)
    this.code = code
  }
}

export interface RoundResult<S> {
  round: Round
  state: S
  profile: Profile
  finished: boolean
  /** Tatsächlich gutgeschrieben; nur an der Guthabengrenze kleiner als round.payout */
  credited: number
}

const need = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new PlayError('missing', `${what} wurde nicht gefunden.`)
  return value
}

/**
 * Schreibaufträge einer Transaktion. Sie laufen gemeinsam statt nacheinander: Jede einzeln abgewartete
 * Anfrage kostet einen Umlauf zum Speicherprozess, bei Auto-Bet summiert sich das.
 */
export class Writes {
  private readonly jobs: Promise<unknown>[] = []
  add(job: Promise<unknown>): void {
    job.catch(() => undefined) // Bei Abbruch meldet die Transaktion den Fehler
    this.jobs.push(job)
  }
  async done(): Promise<void> {
    await Promise.all(this.jobs)
  }
}

/** Bucht einen Betrag und führt das Guthaben mit. Gibt den tatsächlich gebuchten Betrag zurück. */
function book(tx: WriteTx, writes: Writes, profile: Profile, type: LedgerType, amount: number, time: number, round?: Round): number {
  const real = amount > 0 ? Math.min(amount, LIMITS.maxBalance - profile.balance) : amount
  if (real === 0) return 0
  if (profile.balance + real < 0) throw new PlayError('balance', 'Dein Guthaben reicht dafür nicht.')
  profile.balance += real
  const entry: LedgerEntry = { profileId: profile.id, time, type, amount: real, balanceAfter: profile.balance }
  if (round) {
    entry.roundId = round.id!
    entry.gameId = round.gameId
  }
  writes.add(tx.objectStore('ledger').add(entry))
  return real
}

const newSeedPair = (profileId: string, clientSeed: string, time: number): SeedPair => {
  const serverSeed = randomHex(32)
  return { profileId, serverSeed, serverHash: sha256Hex(serverSeed), clientSeed, nextNonce: 0, createdAt: time }
}

async function activeSeed(tx: WriteTx, profileId: string): Promise<SeedPair> {
  const cursor = await tx.objectStore('seeds').index('byProfile').openCursor(profileRange(profileId), 'prev')
  return need(cursor?.value, 'Das Seed-Paar')
}

/** Berechnet eine Runde aus Seeds, Nonce, Optionen und Aktionen neu */
export function replay<O, S, A>(engine: GameEngine<O, S, A>, round: Pick<Round, 'options' | 'baseStake' | 'nonce' | 'actions'>, seed: Pick<SeedPair, 'serverSeed' | 'clientSeed'>): { state: S; stream: FairStream } {
  const stream = new FairStream(seed.serverSeed, seed.clientSeed, round.nonce)
  let state = engine.start(round.options as O, round.baseStake, stream)
  for (const action of round.actions) state = engine.act(state, action as A, stream)
  return { state, stream }
}

export type Outcome = 'win' | 'loss' | 'even'
/** Gewinn: Auszahlung größer als Einsatz. Verlust: kleiner, auch Teilverlust. */
export const outcomeOf = (stake: number, payout: number): Outcome => (payout > stake ? 'win' : payout < stake ? 'loss' : 'even')

function updateStreak(streak: Streak, outcome: Outcome): void {
  if (outcome === 'even') return
  if (outcome === 'win') {
    streak.currentWin++
    streak.currentLoss = 0
    streak.maxWin = Math.max(streak.maxWin, streak.currentWin)
  } else {
    streak.currentLoss++
    streak.currentWin = 0
    streak.maxLoss = Math.max(streak.maxLoss, streak.currentLoss)
  }
}

/** Schließt eine beendete Runde ab: Auszahlung, Tagessumme, Serien */
async function finish<O, S, A>(tx: WriteTx, writes: Writes, engine: GameEngine<O, S, A>, profile: Profile, round: Round, state: S, time: number): Promise<number> {
  round.status = 'done'
  round.finishedAt = time
  round.payout = engine.payout(state)
  round.multiplier = engine.multiplier ? engine.multiplier(state) : effectiveMult(round.payout, round.stake)
  const credited = round.payout > 0 ? book(tx, writes, profile, 'payout', round.payout, time, round) : 0
  if (credited < round.payout) round.credited = credited
  profile.doneRounds++

  const daily = tx.objectStore('dailyStats')
  const streaks = tx.objectStore('streaks')
  const date = localDate(time)
  const groups = [round.gameId, 'alle'] as const
  const [savedDay, ...savedStreaks] = await Promise.all([daily.get([profile.id, date, round.gameId]), ...groups.map((g) => streaks.get([profile.id, g]))])
  const day = savedDay ?? {
    profileId: profile.id, date, gameId: round.gameId, rounds: 0, wagered: 0, paid: 0, maxWin: 0, maxMultiplier: 0,
  }
  day.rounds++
  day.wagered += round.stake
  day.paid += credited
  day.maxWin = Math.max(day.maxWin, credited - round.stake)
  day.maxMultiplier = Math.max(day.maxMultiplier, round.multiplier)
  writes.add(daily.put(day))

  const outcome = outcomeOf(round.stake, round.payout)
  groups.forEach((gameId, i) => {
    const streak = savedStreaks[i] ?? { profileId: profile.id, gameId, currentWin: 0, currentLoss: 0, maxWin: 0, maxLoss: 0 }
    updateStreak(streak, outcome)
    writes.add(streaks.put(streak))
  })
  return credited
}

function checkStake(stake: number): void {
  if (!Number.isInteger(stake) || stake < LIMITS.minStake) throw new PlayError('stake', `Der Mindesteinsatz ist ${formatAmount(LIMITS.minStake)} ${BRAND.coinCode}.`)
  if (stake > LIMITS.maxStake) throw new PlayError('stake', `Der Höchsteinsatz ist ${formatAmount(LIMITS.maxStake)} ${BRAND.coinCode}.`)
}

/** Setzt und startet eine Runde. Ist sie sofort entschieden, wird sie in derselben Transaktion abgerechnet. */
export async function placeBet<O, S, A>(
  profileId: string,
  engine: GameEngine<O, S, A>,
  options: O,
  stakeInput: number,
  extra: { startedAt?: number; now?: number } = {},
): Promise<RoundResult<S>> {
  const problem = engine.validate(options)
  if (problem) throw new PlayError('rule', problem)
  const stake = engine.stakeOf ? engine.stakeOf(options) : stakeInput
  checkStake(stake)
  const time = extra.now ?? Date.now()

  const result = await writeTx(async (tx) => {
    const writes = new Writes()
    const [saved, openRound, seed] = await Promise.all([
      tx.objectStore('profiles').get(profileId),
      tx.objectStore('rounds').index('byStatus').getKey([profileId, 'open', engine.id]),
      activeSeed(tx, profileId),
    ])
    const profile = need(saved, 'Das Profil')
    if (profile.balance < stake) throw new PlayError('balance', 'Dein Guthaben reicht dafür nicht.')
    if (openRound) throw new PlayError('open-round', 'In diesem Spiel läuft noch eine Runde.')
    const round: Round = {
      profileId, gameId: engine.id, time, baseStake: stake, stake, payout: 0, multiplier: 0,
      options, actions: [], seedId: seed.id!, nonce: seed.nextNonce, rulesVersion: engine.rulesVersion, status: 'open',
    }
    if (extra.startedAt !== undefined) round.startedAt = extra.startedAt
    seed.nextNonce++
    writes.add(tx.objectStore('seeds').put(seed))
    round.id = await tx.objectStore('rounds').add(round)
    book(tx, writes, profile, 'stake', -stake, time, round)

    const { state } = replay(engine, round, seed)
    let credited = 0
    const finished = engine.isFinished(state)
    if (finished) {
      credited = await finish(tx, writes, engine, profile, round, state, time)
      writes.add(tx.objectStore('rounds').put(round))
    }
    profile.recent = [engine.id, ...profile.recent.filter((g) => g !== engine.id)].slice(0, 8)
    writes.add(tx.objectStore('profiles').put(profile))
    await writes.done()
    return { round, state, profile, finished, credited }
  })
  if (result.finished) await pruneIfNeeded(result.profile)
  return result
}

/** Speichert eine Aktion und zeigt erst danach ihr Ergebnis */
export async function actOnRound<O, S, A>(engine: GameEngine<O, S, A>, roundId: number, action: A, now = Date.now()): Promise<RoundResult<S>> {
  const result = await writeTx(async (tx) => {
    const writes = new Writes()
    const round = need(await tx.objectStore('rounds').get(roundId), 'Die Runde')
    if (round.status !== 'open') throw new PlayError('rule', 'Diese Runde ist bereits beendet.')
    const [savedProfile, savedSeed] = await Promise.all([tx.objectStore('profiles').get(round.profileId), tx.objectStore('seeds').get(round.seedId)])
    const profile = need(savedProfile, 'Das Profil')
    const seed = need(savedSeed, 'Das Seed-Paar')
    const { state, stream } = replay(engine, round, seed)
    const extra = engine.extraStake(state, action)
    if (extra > profile.balance) throw new PlayError('balance', 'Dein Guthaben reicht dafür nicht.')
    let next: S
    try {
      next = engine.act(state, action, stream)
    } catch (error) {
      if (error instanceof RuleError) throw new PlayError('rule', error.message)
      throw error
    }
    if (extra > 0) {
      book(tx, writes, profile, 'stake', -extra, now, round)
      round.stake += extra
    }
    round.actions = [...round.actions, action]
    const finished = engine.isFinished(next)
    const credited = finished ? await finish(tx, writes, engine, profile, round, next, now) : 0
    writes.add(tx.objectStore('rounds').put(round))
    writes.add(tx.objectStore('profiles').put(profile))
    await writes.done()
    return { round, state: next, profile, finished, credited }
  })
  if (result.finished) await pruneIfNeeded(result.profile)
  return result
}

/** Offene Runde eines Spiels samt neu berechnetem Zustand */
export async function loadOpenRound<O, S, A>(profileId: string, engine: GameEngine<O, S, A>): Promise<{ round: Round; state: S } | null> {
  const database = await db()
  const round = await database.getFromIndex('rounds', 'byStatus', [profileId, 'open', engine.id])
  if (!round) return null
  const seed = need(await database.get('seeds', round.seedId), 'Das Seed-Paar')
  return { round, state: replay(engine, round, seed).state }
}

export async function openRounds(profileId: string): Promise<Round[]> {
  return (await db()).getAllFromIndex('rounds', 'byStatus', IDBKeyRange.bound([profileId, 'open', ''], [profileId, 'open', '\uffff']))
}

/**
 * Löscht die am längsten abgeschlossenen Runden blockweise. Offene Runden, Aufladungen und Zurücksetzungen bleiben.
 * Die gerade beendete Runde ist da schon gebucht. Ein Fehler hier darf sie nicht als gescheitert melden,
 * beim nächsten Abschluss läuft das Aufräumen erneut an.
 */
async function pruneIfNeeded(profile: Profile): Promise<void> {
  if (profile.doneRounds < LIMITS.keepRounds + LIMITS.pruneBlock) return
  await prune(profile.id).catch((error: unknown) => console.warn('Aufräumen alter Runden verschoben', error))
}
/** Je Spiel ist höchstens eine Runde offen. Mehr können sich zwischen Nummer und Abschlusszeit nicht überholen. */
const OVERTAKING = 64
const prune = (profileId: string): Promise<void> =>
  writeTx(async (tx) => {
    const fresh = need(await tx.objectStore('profiles').get(profileId), 'Das Profil')
    const left = Math.max(0, fresh.doneRounds - LIMITS.keepRounds)
    const oldest = await tx.objectStore('rounds').index('byProfile').getAll(profileRange(profileId), left + OVERTAKING)
    const finished = (r: Round): number => r.finishedAt ?? r.time
    const gone = oldest.filter((r) => r.status === 'done').sort((x, y) => finished(x) - finished(y) || x.id! - y.id!).slice(0, left)
    const writes = new Writes()
    const ids = new Set(gone.map((r) => r.id!))
    const entries = (await tx.objectStore('ledger').index('byProfile').getAll(profileRange(profileId))).filter((e) => e.roundId !== undefined && ids.has(e.roundId))
    for (const entry of entries) fresh.prunedSum += entry.amount
    await Promise.all([removeIds(tx, writes, 'ledger', new Set(entries.map((e) => e.id!))), removeIds(tx, writes, 'rounds', ids)])
    fresh.doneRounds -= gone.length
    writes.add(tx.objectStore('profiles').put(fresh))
    await writes.done()
  })

// ---------- Profile ----------

export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ')

export async function listProfiles(): Promise<Profile[]> {
  return (await (await db()).getAll('profiles')).sort((a, b) => a.createdAt - b.createdAt)
}

function checkName(name: string, others: Profile[]): void {
  if (name.length < 1 || [...name].length > LIMITS.maxNameLength) throw new PlayError('rule', 'Der Name braucht 1 bis 20 Zeichen.')
  if (others.some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new PlayError('rule', 'Diesen Namen gibt es schon.')
}

export async function createProfile(nameInput: string, avatar: number, now = Date.now()): Promise<Profile> {
  const name = cleanName(nameInput)
  return writeTx(async (tx) => {
    const all = await tx.objectStore('profiles').getAll()
    if (all.length >= LIMITS.maxProfiles) throw new PlayError('rule', 'Es sind höchstens 10 Profile möglich.')
    checkName(name, all)
    const profile: Profile = {
      id: randomHex(16), name, avatar, balance: 0, prunedSum: 0, doneRounds: 0, createdAt: now,
      settings: { ...DEFAULT_SETTINGS }, favorites: [], recent: [],
    }
    const writes = new Writes()
    writes.add(tx.objectStore('seeds').add(newSeedPair(profile.id, randomHex(8), now)))
    book(tx, writes, profile, 'start', BRAND.startBalance, now)
    writes.add(tx.objectStore('profiles').put(profile))
    await writes.done()
    return profile
  })
}

export async function updateProfile(profileId: string, change: Partial<Pick<Profile, 'name' | 'avatar' | 'settings' | 'favorites'>>): Promise<Profile> {
  return writeTx(async (tx) => {
    const store = tx.objectStore('profiles')
    const profile = need(await store.get(profileId), 'Das Profil')
    if (change.name !== undefined) {
      const name = cleanName(change.name)
      checkName(name, (await store.getAll()).filter((p) => p.id !== profileId))
      profile.name = name
    }
    if (change.avatar !== undefined) profile.avatar = change.avatar
    if (change.settings) profile.settings = change.settings
    if (change.favorites) profile.favorites = change.favorites
    await store.put(profile)
    return profile
  })
}

/** Entfernt ein Profil mit allen zugehörigen Daten innerhalb einer Transaktion */
export async function removeProfileData(tx: WriteTx, profileId: string): Promise<void> {
  const writes = new Writes()
  await Promise.all([
    ...(['ledger', 'rounds', 'seeds'] as const).map(async (name) => removeIds(tx, writes, name, new Set(await tx.objectStore(name).index('byProfile').getAllKeys(profileRange(profileId))))),
    ...(['dailyStats', 'streaks'] as const).map(async (name) => {
      for (const key of await tx.objectStore(name).index('byProfile').getAllKeys(profileId)) writes.add((tx.objectStore(name) as { delete: (key: unknown) => Promise<void> }).delete(key))
    }),
  ])
  writes.add(tx.objectStore('profiles').delete(profileId))
  await writes.done()
}

/** Löscht viele Einträge. Aufeinanderfolgende gehen als ein Bereich weg, einzeln dauern Tausende spürbar lang. */
async function removeIds(tx: WriteTx, writes: Writes, name: 'ledger' | 'rounds' | 'seeds', ids: ReadonlySet<number>): Promise<void> {
  if (ids.size === 0) return
  const store = tx.objectStore(name)
  let from: number | null = null
  let to = 0
  const flush = (): void => {
    if (from !== null) writes.add(store.delete(IDBKeyRange.bound(from, to)))
    from = null
  }
  // Fremde Einträge dazwischen beenden den Bereich
  for (const id of await store.getAllKeys()) {
    if (!ids.has(id)) flush()
    else {
      from ??= id
      to = id
    }
  }
  flush()
}

export const deleteProfile = (profileId: string): Promise<void> => writeTx((tx) => removeProfileData(tx, profileId))

// ---------- Wallet ----------

/** Schreibt Spielgeld gut. Nur das Höchstguthaben begrenzt den Betrag. */
export async function topUp(profileId: string, amount: number, now = Date.now()): Promise<{ profile: Profile; credited: number }> {
  if (!Number.isSafeInteger(amount) || amount < LIMITS.minTopUp) throw new PlayError('rule', `Der kleinste Betrag ist ${formatAmount(LIMITS.minTopUp)} ${BRAND.coinCode}.`)
  return writeTx(async (tx) => {
    const profile = need(await tx.objectStore('profiles').get(profileId), 'Das Profil')
    const writes = new Writes()
    const credited = book(tx, writes, profile, 'topup', amount, now)
    writes.add(tx.objectStore('profiles').put(profile))
    await writes.done()
    return { profile, credited }
  })
}

export async function resetBalance(profileId: string, now = Date.now()): Promise<Profile> {
  return writeTx(async (tx) => {
    const profile = need(await tx.objectStore('profiles').get(profileId), 'Das Profil')
    const writes = new Writes()
    book(tx, writes, profile, 'reset', BRAND.startBalance - profile.balance, now)
    writes.add(tx.objectStore('profiles').put(profile))
    await writes.done()
    return profile
  })
}

/**
 * Geht die Einträge eines Profils von hinten in wachsenden Blöcken durch. Seltene Arten liegen oft weit zurück,
 * Eintrag für Eintrag wäre das bei vollem Speicher sekundenlang zu spüren.
 */
async function scanBack<N extends 'ledger' | 'rounds'>(
  name: N,
  profileId: string,
  before: number | undefined,
  limit: number,
  keep: (entry: Schema[N]['value']) => boolean,
  stop: (entry: Schema[N]['value']) => boolean = () => false,
): Promise<Schema[N]['value'][]> {
  const database = await db()
  const range = IDBKeyRange.bound([profileId, 0], [profileId, before ?? Number.MAX_SAFE_INTEGER], false, before !== undefined)
  const edge = async (direction: 'next' | 'prev'): Promise<number | undefined> =>
    (await database.transaction(name).objectStore(name).index('byProfile').openKeyCursor(range, direction))?.primaryKey
  const [low, last] = await Promise.all([edge('next'), edge('prev')])
  const out: Schema[N]['value'][] = []
  if (low === undefined || last === undefined) return out
  let size = Math.max(limit === Infinity ? 0 : limit, 100)
  for (let high = last; high >= low; ) {
    const from = Math.max(low, high - size + 1)
    const block = (await database.getAllFromIndex(name, 'byProfile', IDBKeyRange.bound([profileId, from], [profileId, high]))) as Schema[N]['value'][]
    for (const entry of block.reverse()) {
      if (stop(entry)) return out
      if (keep(entry)) out.push(entry)
      if (out.length >= limit) return out
    }
    high = from - 1
    size = Math.min(size * 4, 4000)
  }
  return out
}

/** Buchungen, neueste zuerst */
export const listLedger = (profileId: string, filter: LedgerType | null, limit: number, before?: number): Promise<LedgerEntry[]> =>
  scanBack('ledger', profileId, before, limit, (e) => !filter || e.type === filter)

/** Abgeschlossene Runden, neueste zuerst */
export const listRounds = (profileId: string, filter: { gameId?: GameId | null; winsOnly?: boolean }, limit: number, before?: number): Promise<Round[]> =>
  scanBack('rounds', profileId, before, limit, (r) => r.status === 'done' && (!filter.gameId || r.gameId === filter.gameId) && (!filter.winsOnly || outcomeOf(r.stake, r.payout) === 'win'))

/** Letzte abgeschlossene Runden eines Spiels, neueste zuerst */
export async function latestRounds(profileId: string, gameId: GameId, limit: number): Promise<Round[]> {
  const out: Round[] = []
  // Gleiche Indexwerte sind nach Kennung sortiert
  let cursor = await (await db()).transaction('rounds').store.index('byStatus').openCursor(IDBKeyRange.only([profileId, 'done', gameId]), 'prev')
  while (cursor && out.length < limit) {
    out.push(cursor.value)
    cursor = out.length < limit ? await cursor.continue() : null
  }
  return out
}

export const getRound = async (id: number): Promise<Round | undefined> => (await db()).get('rounds', id)

// ---------- Seeds ----------

export async function currentSeed(profileId: string): Promise<SeedPair> {
  const cursor = await (await db()).transaction('seeds').store.index('byProfile').openCursor(profileRange(profileId), 'prev')
  return need(cursor?.value, 'Das Seed-Paar')
}

export const getSeed = async (id: number): Promise<SeedPair | undefined> => (await db()).get('seeds', id)

export async function listSeeds(profileId: string): Promise<SeedPair[]> {
  return (await (await db()).getAllFromIndex('seeds', 'byProfile', profileRange(profileId))).reverse()
}

export const isClientSeed = (seed: string): boolean => seed.length >= 1 && seed.length <= 64 && !seed.includes(':')

/** Deckt das alte Seed-Paar auf und legt ein neues an. Nur ohne offene Runden. */
export async function rotateSeed(profileId: string, clientSeed?: string, now = Date.now()): Promise<{ old: SeedPair; next: SeedPair }> {
  const wanted = clientSeed?.trim()
  if (wanted !== undefined && !isClientSeed(wanted))
    throw new PlayError('rule', 'Der Client-Seed braucht 1 bis 64 Zeichen ohne Doppelpunkt.')
  return writeTx(async (tx) => {
    const open = await tx.objectStore('rounds').index('byStatus').getKey(IDBKeyRange.bound([profileId, 'open', ''], [profileId, 'open', '\uffff']))
    if (open !== undefined) throw new PlayError('open-round', 'Beende zuerst alle offenen Runden.')
    const old = await activeSeed(tx, profileId)
    old.revealedAt = now
    await tx.objectStore('seeds').put(old)
    const next = newSeedPair(profileId, wanted ?? old.clientSeed, now)
    next.id = await tx.objectStore('seeds').add(next)
    return { old, next }
  })
}

// ---------- Statistik ----------

export async function loadStats(profileId: string): Promise<{ days: import('../storage/db.ts').DailyStat[]; streaks: Streak[] }> {
  const database = await db()
  const [days, streaks] = await Promise.all([
    database.getAllFromIndex('dailyStats', 'byProfile', profileId),
    database.getAllFromIndex('streaks', 'byProfile', profileId),
  ])
  return { days, streaks }
}

export async function roundsSince(profileId: string, since: number): Promise<Round[]> {
  // Runden sind nach Kennung sortiert; offene können viel älter sein als ihr Abschluss
  const out = await scanBack('rounds', profileId, undefined, Infinity, (r) => r.status === 'done' && (r.finishedAt ?? r.time) >= since, (r) => r.time < since - 86_400_000)
  return out.sort((a, b) => (a.finishedAt ?? a.time) - (b.finishedAt ?? b.time))
}
