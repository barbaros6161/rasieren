import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { GameId } from '../engine/types.ts'

export interface Settings {
  sound: boolean
  effects: number
  music: boolean
  musicVolume: number
  turbo: boolean
  bots: boolean
  hotkeys: boolean
}
export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  effects: 0.7,
  music: false,
  musicVolume: 0.4,
  turbo: false,
  bots: true,
  hotkeys: true,
}

export interface Profile {
  id: string
  name: string
  avatar: number
  balance: number
  /** Summe der Buchungen, die mit alten Runden gelöscht wurden */
  prunedSum: number
  /** Abgeschlossene Runden, die noch im Detail vorliegen */
  doneRounds: number
  createdAt: number
  settings: Settings
  favorites: GameId[]
  recent: GameId[]
}

export type LedgerType = 'start' | 'topup' | 'stake' | 'payout' | 'reset'
export interface LedgerEntry {
  id?: number
  profileId: string
  time: number
  type: LedgerType
  amount: number
  balanceAfter: number
  roundId?: number
  gameId?: GameId
}

export interface Round {
  id?: number
  profileId: string
  gameId: GameId
  time: number
  finishedAt?: number
  /** Einsatz beim Start, Grundlage jeder Neuberechnung */
  baseStake: number
  /** Alle gebuchten Einsätze einschließlich Verdoppeln, Teilen und Versicherung */
  stake: number
  payout: number
  /** Nur gesetzt, wenn das Höchstguthaben die Gutschrift gekappt hat */
  credited?: number
  multiplier: number
  options: unknown
  actions: unknown[]
  seedId: number
  nonce: number
  rulesVersion: number
  /** Nur Crash: geplanter Beginn des Anstiegs */
  startedAt?: number
  status: 'open' | 'done'
}

export interface SeedPair {
  id?: number
  profileId: string
  serverSeed: string
  serverHash: string
  clientSeed: string
  nextNonce: number
  createdAt: number
  revealedAt?: number
}

export interface DailyStat {
  profileId: string
  /** Lokales Datum JJJJ-MM-TT */
  date: string
  gameId: GameId
  rounds: number
  wagered: number
  paid: number
  /** Höchster Reingewinn einer Runde */
  maxWin: number
  maxMultiplier: number
}

export interface Streak {
  profileId: string
  gameId: GameId | 'alle'
  currentWin: number
  currentLoss: number
  maxWin: number
  maxLoss: number
}

export interface Schema extends DBSchema {
  profiles: { key: string; value: Profile }
  ledger: {
    key: number
    value: LedgerEntry
    indexes: { byProfile: [string, number]; byRound: number }
  }
  rounds: {
    key: number
    value: Round
    indexes: { byProfile: [string, number]; byStatus: [string, string, string]; bySeed: number }
  }
  seeds: { key: number; value: SeedPair; indexes: { byProfile: [string, number] } }
  dailyStats: { key: [string, string, string]; value: DailyStat; indexes: { byProfile: string } }
  streaks: { key: [string, string]; value: Streak; indexes: { byProfile: string } }
  meta: { key: string; value: unknown }
}

export type Database = IDBPDatabase<Schema>
export type StoreName = 'profiles' | 'ledger' | 'rounds' | 'seeds' | 'dailyStats' | 'streaks'
export const ALL_STORES: StoreName[] = ['profiles', 'ledger', 'rounds', 'seeds', 'dailyStats', 'streaks']
export type WriteTx = IDBPTransaction<Schema, StoreName[], 'readwrite'>

export const DB_NAME = 'rasieren'
export const DB_VERSION = 1

let open: Promise<Database> | null = null

export function db(): Promise<Database> {
  open ??= openDB<Schema>(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion) {
      // Jede neue Version bekommt hier einen eigenen, getesteten Schritt.
      if (oldVersion < 1) {
        database.createObjectStore('profiles', { keyPath: 'id' })
        const ledger = database.createObjectStore('ledger', { keyPath: 'id', autoIncrement: true })
        ledger.createIndex('byProfile', ['profileId', 'id'])
        ledger.createIndex('byRound', 'roundId')
        const rounds = database.createObjectStore('rounds', { keyPath: 'id', autoIncrement: true })
        rounds.createIndex('byProfile', ['profileId', 'id'])
        rounds.createIndex('byStatus', ['profileId', 'status', 'gameId'])
        rounds.createIndex('bySeed', 'seedId')
        database.createObjectStore('seeds', { keyPath: 'id', autoIncrement: true }).createIndex('byProfile', ['profileId', 'id'])
        database.createObjectStore('dailyStats', { keyPath: ['profileId', 'date', 'gameId'] }).createIndex('byProfile', 'profileId')
        database.createObjectStore('streaks', { keyPath: ['profileId', 'gameId'] }).createIndex('byProfile', 'profileId')
        database.createObjectStore('meta')
      }
    },
    terminated() {
      open = null
    },
  })
  return open
}

export async function closeDb(): Promise<void> {
  if (!open) return
  const database = await open
  database.close()
  open = null
}

/** Schreibt in einer einzigen Transaktion. Wirft die Funktion, wird nichts gespeichert. */
export async function writeTx<T>(run: (tx: WriteTx) => Promise<T>): Promise<T> {
  const tx = (await db()).transaction(ALL_STORES, 'readwrite', { durability: 'relaxed' })
  try {
    const result = await run(tx)
    await tx.done
    return result
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // Transaktion war schon beendet
    }
    await tx.done.catch(() => undefined)
    throw error
  }
}

/** Alle Einträge eines Profils in einem [profileId, id]-Index */
export const profileRange = (profileId: string): IDBKeyRange => IDBKeyRange.bound([profileId, 0], [profileId, Number.MAX_SAFE_INTEGER])

export function localDate(time: number): string {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
