import { BRAND } from '../../config/brand.ts'
import { LIMITS } from '../../config/limits.ts'
import { RuleError, type GameEngine, type GameId } from '../engine/types.ts'
import { FairStream, randomHex, sha256Hex } from '../fairness/stream.ts'
import { effectiveMult } from '../money/money.ts'
import {
  DEFAULT_SETTINGS, db, localDate, profileRange, writeTx,
  type LedgerEntry, type LedgerType, type Profile, type Round, type SeedPair, type Streak, type WriteTx,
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
class Writes {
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
  if (!Number.isInteger(stake) || stake < LIMITS.minStake) throw new PlayError('stake', 'Der Mindesteinsatz ist 1,00 KLG.')
  if (stake > LIMITS.maxStake) throw new PlayError('stake', 'Der Höchsteinsatz ist 100.000,00 KLG.')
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

/** Löscht alte Runden blockweise. Offene Runden, Aufladungen und Zurücksetzungen bleiben. */
async function pruneIfNeeded(profile: Profile): Promise<void> {
  if (profile.doneRounds < LIMITS.keepRounds + LIMITS.pruneBlock) return
  await writeTx(async (tx) => {
    const fresh = need(await tx.objectStore('profiles').get(profile.id), 'Das Profil')
    let left = Math.max(0, fresh.doneRounds - LIMITS.keepRounds)
    let cursor = await tx.objectStore('rounds').index('byProfile').openCursor(profileRange(profile.id))
    while (cursor && left > 0) {
      if (cursor.value.status === 'done') {
        const entries = await tx.objectStore('ledger').index('byRound').getAll(cursor.value.id!)
        for (const entry of entries) {
          fresh.prunedSum += entry.amount
          await tx.objectStore('ledger').delete(entry.id!)
        }
        await cursor.delete()
        fresh.doneRounds--
        left--
      }
      cursor = await cursor.continue()
    }
    await tx.objectStore('profiles').put(fresh)
  })
}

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
  await tx.objectStore('profiles').delete(profileId)
  for (const name of ['ledger', 'rounds', 'seeds'] as const) {
    let cursor = await tx.objectStore(name).index('byProfile').openCursor(profileRange(profileId))
    while (cursor) {
      await cursor.delete()
      cursor = await cursor.continue()
    }
  }
  for (const name of ['dailyStats', 'streaks'] as const) {
    let cursor = await tx.objectStore(name).index('byProfile').openCursor(profileId)
    while (cursor) {
      await cursor.delete()
      cursor = await cursor.continue()
    }
  }
}

export const deleteProfile = (profileId: string): Promise<void> => writeTx((tx) => removeProfileData(tx, profileId))

// ---------- Wallet ----------

/** Schreibt Spielgeld gut. Nur das Höchstguthaben begrenzt den Betrag. */
export async function topUp(profileId: string, amount: number, now = Date.now()): Promise<{ profile: Profile; credited: number }> {
  if (!Number.isSafeInteger(amount) || amount < LIMITS.minTopUp) throw new PlayError('rule', 'Der kleinste Betrag ist 1,00 KLG.')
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

/** Buchungen, neueste zuerst */
export async function listLedger(profileId: string, filter: LedgerType | null, limit: number, before?: number): Promise<LedgerEntry[]> {
  const range = IDBKeyRange.bound([profileId, 0], [profileId, before ?? Number.MAX_SAFE_INTEGER], false, before !== undefined)
  const out: LedgerEntry[] = []
  let cursor = await (await db()).transaction('ledger').store.index('byProfile').openCursor(range, 'prev')
  while (cursor && out.length < limit) {
    if (!filter || cursor.value.type === filter) out.push(cursor.value)
    cursor = await cursor.continue()
  }
  return out
}

/** Abgeschlossene Runden, neueste zuerst */
export async function listRounds(profileId: string, filter: { gameId?: GameId | null; winsOnly?: boolean }, limit: number, before?: number): Promise<Round[]> {
  const range = IDBKeyRange.bound([profileId, 0], [profileId, before ?? Number.MAX_SAFE_INTEGER], false, before !== undefined)
  const out: Round[] = []
  let cursor = await (await db()).transaction('rounds').store.index('byProfile').openCursor(range, 'prev')
  while (cursor && out.length < limit) {
    const r = cursor.value
    if (r.status === 'done' && (!filter.gameId || r.gameId === filter.gameId) && (!filter.winsOnly || outcomeOf(r.stake, r.payout) === 'win')) out.push(r)
    cursor = await cursor.continue()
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

/** Deckt das alte Seed-Paar auf und legt ein neues an. Nur ohne offene Runden. */
export async function rotateSeed(profileId: string, clientSeed?: string, now = Date.now()): Promise<{ old: SeedPair; next: SeedPair }> {
  const wanted = clientSeed?.trim()
  if (wanted !== undefined && (wanted.length < 1 || wanted.length > 64 || wanted.includes(':')))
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
  const out: Round[] = []
  let cursor = await (await db()).transaction('rounds').store.index('byProfile').openCursor(profileRange(profileId), 'prev')
  while (cursor) {
    const r = cursor.value
    // Runden werden nach Kennung sortiert; offene können viel älter sein als ihr Abschluss
    if (r.time < since - 86_400_000) break
    if (r.status === 'done' && (r.finishedAt ?? r.time) >= since) out.push(r)
    cursor = await cursor.continue()
  }
  return out.sort((a, b) => (a.finishedAt ?? a.time) - (b.finishedAt ?? b.time))
}
