import 'fake-indexeddb/auto'
import * as fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIMITS } from '../../config/limits.ts'
import { blackjackEngine, total, type BlackjackAction, type BlackjackState } from '../../games/blackjack/engine.ts'
import { crashEngine } from '../../games/crash/engine.ts'
import { diceEngine } from '../../games/dice/engine.ts'
import { ENGINES } from '../../games/engines.ts'
import { hiloEngine } from '../../games/hilo/engine.ts'
import { minesEngine } from '../../games/mines/engine.ts'
import { overflowEngine } from '../../games/overflow/engine.ts'
import { parcoursEngine } from '../../games/parcours/engine.ts'
import { penaltyEngine } from '../../games/penalty/engine.ts'
import { rouletteEngine } from '../../games/roulette/engine.ts'
import { rpsEngine } from '../../games/rps/engine.ts'
import { towerEngine } from '../../games/tower/engine.ts'
import type { GameEngine } from '../engine/types.ts'
import { sha256Hex } from '../fairness/stream.ts'
import { exportProfile, freeName, importProfile, parseBackup } from '../storage/backup.ts'
import { ALL_STORES, closeDb, db, writeTx, type Profile } from '../storage/db.ts'
import {
  actOnRound, createProfile, currentSeed, deleteProfile, getSeed, latestRounds, listLedger, listProfiles, listRounds, loadOpenRound, loadStats, placeBet, PlayError, replay,
  resetBalance, rotateSeed, topUp,
} from './service.ts'

beforeEach(async () => {
  await writeTx(async (tx) => {
    for (const name of ALL_STORES) await tx.objectStore(name).clear()
  })
})

const fresh = (name = 'Mia'): Promise<Profile> => createProfile(name, 0)
const load = async (id: string): Promise<Profile> => (await (await db()).get('profiles', id))!
const code = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p
    return 'ok'
  } catch (e) {
    return e instanceof PlayError ? e.code : `unerwartet: ${String(e)}`
  }
}
async function checkBooks(id: string, lastEntryKept = true): Promise<void> {
  const profile = await load(id)
  const entries = (await listLedger(id, null, 1e9)).reverse()
  expect(profile.balance).toBeGreaterThanOrEqual(0)
  expect(entries.reduce((a, e) => a + e.amount, profile.prunedSum)).toBe(profile.balance)
  if (lastEntryKept && entries.length > 0) expect(entries.at(-1)!.balanceAfter).toBe(profile.balance)
}

describe('Wallet', () => {
  it('startet mit 1.000 und schreibt beliebige Beträge gut', async () => {
    const p = await fresh()
    expect(p.balance).toBe(100_000)
    const { credited } = await topUp(p.id, 123_456_789_00)
    expect(credited).toBe(123_456_789_00)
    expect(await code(topUp(p.id, 99))).toBe('rule')
    await checkBooks(p.id)
  })

  it('kappt nur am Höchstguthaben und bucht den echten Betrag', async () => {
    const p = await fresh()
    const first = await topUp(p.id, Number.MAX_SAFE_INTEGER)
    expect(first.profile.balance).toBe(LIMITS.maxBalance)
    expect(first.credited).toBe(LIMITS.maxBalance - 100_000)
    const second = await topUp(p.id, 100)
    expect(second.credited).toBe(0)
    expect(await listLedger(p.id, 'topup', 10)).toHaveLength(1)
    await checkBooks(p.id)
  })

  it('merkt sich an der Runde, was am Höchstguthaben wirklich gutgeschrieben wurde', async () => {
    const { id } = await fresh()
    // Jede Runde beginnt am Höchstguthaben. Bei 98 % Chance bleibt in 20 Runden nie ein Gewinn aus.
    for (let i = 0; i < 20; i++) {
      await topUp(id, LIMITS.maxBalance)
      await placeBet(id, diceEngine, { chance: 9800, direction: 'under' }, 10_000_000)
    }
    const rounds = await listRounds(id, {}, 100)
    const capped = rounds.filter((r) => r.credited !== undefined)
    expect(capped.length).toBeGreaterThan(0)
    for (const r of capped) expect(r.credited!).toBeLessThan(r.payout)
    const ledger = await listLedger(id, 'payout', 100)
    for (const r of rounds) if (r.payout > 0) expect(ledger.find((e) => e.roundId === r.id)?.amount ?? 0).toBe(r.credited ?? r.payout)
    await checkBooks(id)
  })
  it('blättert lückenlos und ohne Doppelte, auch zwischen fremden Einträgen', async () => {
    const [a, b] = [await fresh('A'), await fresh('B')]
    for (let i = 0; i < 260; i++) {
      const { id } = i % 3 ? a : b
      if (i % 5) await placeBet(id, diceEngine, { chance: 5000, direction: 'under' }, 100)
      else await placeBet(id, rouletteEngine, { bets: { rot: 100 } }, 100)
    }
    const all = (await (await db()).getAllFromIndex('rounds', 'byProfile', IDBKeyRange.bound([a.id, 0], [a.id, Number.MAX_SAFE_INTEGER]))).reverse()
    const paged = async (filter: Parameters<typeof listRounds>[1]): Promise<number[]> => {
      const ids: number[] = []
      for (;;) {
        const page = await listRounds(a.id, filter, 40, ids.at(-1))
        ids.push(...page.map((r) => r.id!))
        if (page.length < 40) return ids
      }
    }
    expect(await paged({})).toEqual(all.map((r) => r.id))
    expect(await paged({ gameId: 'roulette' })).toEqual(all.filter((r) => r.gameId === 'roulette').map((r) => r.id))
    expect(await paged({ winsOnly: true })).toEqual(all.filter((r) => r.payout > r.stake).map((r) => r.id))
    expect((await latestRounds(a.id, 'roulette', 10)).map((r) => r.id)).toEqual(all.filter((r) => r.gameId === 'roulette').slice(0, 10).map((r) => r.id))
  })
  it('setzt auf 1.000 zurück', async () => {
    const p = await fresh()
    await topUp(p.id, 5_000)
    expect((await resetBalance(p.id)).balance).toBe(100_000)
    await checkBooks(p.id)
  })
})

describe('Runden', () => {
  it('prüft Einsatz, Guthaben und Optionen', async () => {
    const p = await fresh()
    const dice = { chance: 5000, direction: 'under' } as const
    expect(await code(placeBet(p.id, diceEngine, dice, 99))).toBe('stake')
    expect(await code(placeBet(p.id, diceEngine, dice, 100_001))).toBe('balance')
    expect(await code(placeBet(p.id, diceEngine, dice, LIMITS.maxStake + 1))).toBe('stake')
    expect(await code(placeBet(p.id, diceEngine, { chance: 9801, direction: 'under' }, 100))).toBe('rule')
    expect((await load(p.id)).balance).toBe(100_000)
    expect((await currentSeed(p.id)).nextNonce).toBe(0)
  })

  it('zählt die Nonce hoch und bucht gleichzeitige Einsätze sauber', async () => {
    const p = await fresh()
    const all = await Promise.all(Array.from({ length: 20 }, () => placeBet(p.id, diceEngine, { chance: 5000, direction: 'over' }, 1_000)))
    expect(new Set(all.map((r) => r.round.nonce)).size).toBe(20)
    expect((await currentSeed(p.id)).nextNonce).toBe(20)
    await checkBooks(p.id)
    const { days, streaks } = await loadStats(p.id)
    expect(days[0]).toMatchObject({ rounds: 20, wagered: 20_000 })
    expect(streaks.find((s) => s.gameId === 'alle')!.maxLoss).toBeGreaterThanOrEqual(0)
  })

  it('erlaubt nur eine offene Runde je Spiel und sperrt den Seed-Wechsel', async () => {
    const p = await fresh()
    const { round } = await placeBet(p.id, minesEngine, { mines: 3 }, 500)
    expect(await code(placeBet(p.id, minesEngine, { mines: 3 }, 500))).toBe('open-round')
    expect(await code(rotateSeed(p.id))).toBe('open-round')
    expect(await code(actOnRound(minesEngine, round.id!, { type: 'cashout' }))).toBe('rule')
    const open = await loadOpenRound(p.id, minesEngine)
    const safe = Array.from({ length: 25 }, (_, i) => i).find((i) => !open!.state.positions.includes(i))!
    await actOnRound(minesEngine, round.id!, { type: 'open', index: safe })
    const done = await actOnRound(minesEngine, round.id!, { type: 'cashout' })
    expect(done.round.payout).toBe(560)
    expect(await code(actOnRound(minesEngine, round.id!, { type: 'cashout' }))).toBe('rule')
    await checkBooks(p.id)
  })

  it('berechnet jede Runde nach dem Seed-Wechsel identisch neu', async () => {
    const p = await fresh()
    await topUp(p.id, 10_000_000)
    for (let i = 0; i < 30; i++) await placeBet(p.id, rouletteEngine, { bets: { rot: 100, n7: 50, 'split:0-1': 25 } }, 0)
    const { old, next } = await rotateSeed(p.id, 'mein seed')
    expect(old.revealedAt).toBeDefined()
    expect(next).toMatchObject({ clientSeed: 'mein seed', nextNonce: 0 })
    expect(await code(rotateSeed(p.id, 'a:b'))).toBe('rule')
    for (const round of await listRounds(p.id, {}, 100)) {
      const seed = (await getSeed(round.seedId))!
      const { state } = replay(ENGINES[round.gameId] as unknown as typeof rouletteEngine, round, seed)
      expect(rouletteEngine.payout(state)).toBe(round.payout)
    }
  })
})

describe('Wiederaufnahme', () => {
  type Any = GameEngine<unknown, unknown, unknown>
  const games: [string, Any, unknown, (state: never) => unknown][] = [
    ['Mines', minesEngine as unknown as Any, { mines: 3 }, (s: { opened: number[] }) => (s.opened.length >= 4 ? { type: 'cashout' } : { type: 'open', index: s.opened.length * 5 })],
    ['Turm', towerEngine as unknown as Any, { level: 'leicht' }, (s: { picks: number[] }) => (s.picks.length >= 4 ? { type: 'cashout' } : { type: 'pick', field: s.picks.length % 4 })],
    ['Schere, Stein, Papier', rpsEngine as unknown as Any, {}, (s: { duels: unknown[]; wins: number }) => (s.wins >= 2 ? { type: 'cashout' } : { type: 'throw', hand: s.duels.length % 3 })],
    ['Elfmeter', penaltyEngine as unknown as Any, { level: 'leicht' }, (s: { shots: unknown[] }) => (s.shots.length >= 4 ? { type: 'cashout' } : { type: 'shoot', zone: s.shots.length })],
    ['Überlauf', overflowEngine as unknown as Any, { level: 'leicht' }, (s: { fills: number }) => (s.fills >= 4 ? { type: 'cashout' } : { type: 'fill' })],
    ['Parcours', parcoursEngine as unknown as Any, { level: 'mittel' }, (s: { steps: number }) => (s.steps >= 5 ? { type: 'cashout' } : { type: 'step' })],
    ['Höher oder Tiefer', hiloEngine as unknown as Any, {}, (s: { hits: number; skips: number }) => (s.hits >= 3 ? { type: 'cashout' } : s.skips < 2 ? { type: 'skip' } : { type: 'guess', side: 'a' })],
    ['Blackjack', blackjackEngine as unknown as Any, { seats: [500, 700, 300] }, (s: BlackjackState): BlackjackAction => {
      if (s.phase === 'insurance') return { type: 'insurance', take: s.seat % 2 === 0 }
      const hand = s.seats[s.seat]!.hands[s.hand]!
      if (blackjackEngine.extraStake(s, { type: 'split' }) > 0) return { type: 'split' }
      const value = total(hand.cards).value
      if (hand.cards.length === 2 && value >= 9 && value <= 11) return { type: 'double' }
      return value < 17 ? { type: 'hit' } : { type: 'stand' }
    }],
  ]

  it.each(games)('%s: Neuladen nach jeder Aktion ändert nichts', async (_name, engine, options, choose) => {
    const p = await fresh()
    await topUp(p.id, 100_000_000)
    for (let i = 0; i < 25; i++) {
      let current = await placeBet(p.id, engine, options, 1_000)
      const seed = (await getSeed(current.round.seedId))!
      while (!current.finished) {
        await closeDb() // wie ein Neustart der App
        const open = (await loadOpenRound(p.id, engine))!
        expect(open.state).toEqual(current.state)
        current = await actOnRound(engine, open.round.id!, choose(open.state as never))
      }
      // Durchgespielt ohne Neuladen kommt dasselbe heraus
      expect(replay(engine, current.round, seed).state).toEqual(current.state)
      expect(engine.payout(current.state)).toBe(current.round.payout)
      await checkBooks(p.id)
    }
  })

  it('Crash: automatischer Ausstieg und Abbruch', async () => {
    const p = await fresh()
    for (let i = 0; i < 40; i++) {
      const { round, state } = await placeBet(p.id, crashEngine, { auto: 150 }, 100, { startedAt: 1 })
      const done = await actOnRound(crashEngine, round.id!, { type: 'settle' })
      expect(done.round.payout).toBe(state.crashAt >= 150 ? 150 : 0)
    }
    await checkBooks(p.id)
  })
})

describe('Geldregel', () => {
  it('Guthaben wird nie negativ, und die Buchungen ergeben das Guthaben', async () => {
    const step = fc.oneof(
      fc.record({ kind: fc.constant('dice' as const), stake: fc.integer({ min: 1, max: 200_000 }), chance: fc.integer({ min: 1, max: 9800 }) }),
      fc.record({ kind: fc.constant('blackjack' as const), stake: fc.integer({ min: 100, max: 40_000 }), chance: fc.integer({ min: 0, max: 4 }) }),
      fc.record({ kind: fc.constant('topup' as const), stake: fc.integer({ min: 1, max: 1_000_000 }), chance: fc.constant(0) }),
      fc.record({ kind: fc.constant('reset' as const), stake: fc.constant(0), chance: fc.constant(0) }),
    )
    let n = 0
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 25 }), async (steps) => {
        const p = await fresh(`Test ${n++}`)
        for (const s of steps) {
          if (s.kind === 'dice') await code(placeBet(p.id, diceEngine, { chance: s.chance, direction: 'under' }, s.stake))
          else if (s.kind === 'topup') await code(topUp(p.id, s.stake))
          else if (s.kind === 'reset') await resetBalance(p.id)
          else {
            const actions: BlackjackAction[] = [{ type: 'split' }, { type: 'double' }, { type: 'hit' }, { type: 'stand' }, { type: 'stand' }]
            if ((await code(placeBet(p.id, blackjackEngine, { seats: [s.stake] }, 0))) !== 'ok') continue
            for (let open = await loadOpenRound(p.id, blackjackEngine); open; open = await loadOpenRound(p.id, blackjackEngine)) {
              const wanted: BlackjackAction = open.state.phase === 'insurance' ? { type: 'insurance', take: s.chance % 2 === 0 } : actions[s.chance]!
              const result = await code(actOnRound(blackjackEngine, open.round.id!, wanted))
              if (result !== 'ok') await code(actOnRound(blackjackEngine, open.round.id!, open.state.phase === 'insurance' ? { type: 'insurance', take: false } : { type: 'stand' }))
            }
          }
          await checkBooks(p.id)
        }
        await deleteProfile(p.id)
      }),
      { numRuns: 40 },
    )
  })

  it('stimmt auch nach dem Löschen alter Runden', async () => {
    const p = await fresh()
    await topUp(p.id, 1_000_000_00)
    // Künstlich an die Grenze bringen, damit der Test nicht 10.500 Runden braucht
    const { round: open } = await placeBet(p.id, minesEngine, { mines: 1 }, 100)
    for (let i = 0; i < 30; i++) await placeBet(p.id, diceEngine, { chance: 5000, direction: 'under' }, 777)
    await writeTx(async (tx) => {
      const profile = (await tx.objectStore('profiles').get(p.id))!
      profile.doneRounds = LIMITS.keepRounds + LIMITS.pruneBlock - 1
      await tx.objectStore('profiles').put(profile)
    })
    await placeBet(p.id, diceEngine, { chance: 5000, direction: 'under' }, 777)
    const left = await listRounds(p.id, {}, 1000)
    expect(left.length).toBeLessThan(31)
    expect((await loadOpenRound(p.id, minesEngine))!.round.id).toBe(open.id)
    expect((await load(p.id)).prunedSum).not.toBe(0)
    expect((await loadStats(p.id)).days[0]!.rounds).toBe(31)
    // Der Zähler war künstlich erhöht, deshalb ist hier auch die jüngste Buchung gelöscht
    await checkBooks(p.id, false)
  })
  describe('mit verkleinerten Grenzen', () => {
    const limits = LIMITS as { keepRounds: number; pruneBlock: number }
    const before = { ...limits }
    beforeEach(() => void Object.assign(limits, { keepRounds: 20, pruneBlock: 5 }))
    afterEach(() => void Object.assign(limits, { keepRounds: before.keepRounds, pruneBlock: before.pruneBlock }))

    it('löscht nach Abschlusszeit, eine lange offene Runde bleibt nach ihrem Ende erhalten', async () => {
      const { id } = await fresh()
      let now = 1_000_000
      const { round } = await placeBet(id, rpsEngine, {}, 500, { now })
      for (let i = 0; i < 24; i++) await placeBet(id, diceEngine, { chance: 5000, direction: 'under' }, 100, { now: ++now })
      // Dieser Abschluss ist der 25. und löst das Aufräumen aus
      let status = 'open'
      while (status === 'open') status = (await actOnRound(rpsEngine, round.id!, { type: 'throw', hand: 0 }, ++now)).state.status
      const left = await listRounds(id, {}, 100)
      expect(left).toHaveLength(20)
      expect(left.some((r) => r.id === round.id)).toBe(true)
      await checkBooks(id)
    })

    it('lässt beim Aufräumen und Löschen die Einträge anderer Profile unberührt', async () => {
      const [x, y] = [await fresh('X'), await fresh('Y')]
      // Verschachtelt gespielt: In der Datenbank liegen die Einträge beider Profile durcheinander
      for (let i = 0; i < 30; i++) {
        await placeBet(x.id, diceEngine, { chance: 5000, direction: 'under' }, 100)
        if (i % 4 === 0) await placeBet(y.id, diceEngine, { chance: 5000, direction: 'under' }, 100)
        if (i % 7 === 0) await topUp(x.id, 100)
      }
      expect(await listRounds(x.id, {}, 100)).toHaveLength(20)
      expect(await listLedger(x.id, 'topup', 100)).toHaveLength(5)
      expect(await listRounds(y.id, {}, 100)).toHaveLength(8)
      await checkBooks(x.id)
      await checkBooks(y.id)
      const before = [await listLedger(y.id, null, 100), await listRounds(y.id, {}, 100), await loadStats(y.id)]
      await deleteProfile(x.id)
      expect([await listLedger(y.id, null, 100), await listRounds(y.id, {}, 100), await loadStats(y.id)]).toEqual(before)
      const database = await db()
      for (const name of ['ledger', 'rounds', 'seeds'] as const) expect((await database.getAll(name)).every((e) => e.profileId === y.id), name).toBe(true)
      expect((await loadStats(x.id)).days).toEqual([])
    })

    it('meldet eine gebuchte Runde nicht als gescheitert, wenn nur das Aufräumen scheitert', async () => {
      const { id } = await fresh()
      for (let i = 0; i < 24; i++) await placeBet(id, diceEngine, { chance: 5000, direction: 'under' }, 100)
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const remove = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => { throw new DOMException('voll', 'QuotaExceededError') })
      const { profile } = await placeBet(id, diceEngine, { chance: 5000, direction: 'under' }, 100)
      expect(warn).toHaveBeenCalledOnce()
      remove.mockRestore()
      warn.mockRestore()
      expect((await load(id)).balance).toBe(profile.balance)
      expect(await listRounds(id, {}, 100)).toHaveLength(25)
      // Beim nächsten Abschluss wird es nachgeholt
      await placeBet(id, diceEngine, { chance: 5000, direction: 'under' }, 100)
      expect(await listRounds(id, {}, 100)).toHaveLength(20)
      await checkBooks(id)
    })
  })
})

describe('Profile und Datensicherung', () => {
  it('hält Profile getrennt und Namen eindeutig', async () => {
    const [a, b] = [await fresh('Anna'), await fresh('Ben')]
    expect(await code(createProfile(' anna ', 1))).toBe('rule')
    expect(await code(createProfile('   ', 1))).toBe('rule')
    await placeBet(a.id, diceEngine, { chance: 1, direction: 'under' }, 5_000)
    expect((await load(b.id)).balance).toBe(100_000)
    expect(await listRounds(b.id, {}, 10)).toHaveLength(0)
    await deleteProfile(a.id)
    expect((await listProfiles()).map((p) => p.name)).toEqual(['Ben'])
    expect(await listLedger(a.id, null, 10)).toHaveLength(0)
    expect(await listLedger(b.id, null, 10)).toHaveLength(1)
  })

  it('stellt ein Profil nach Export, Löschen und Import vollständig wieder her', async () => {
    const p = await fresh('Zoë')
    await topUp(p.id, 50_000)
    for (let i = 0; i < 12; i++) await placeBet(p.id, diceEngine, { chance: 4000, direction: 'over' }, 300)
    await rotateSeed(p.id)
    const open = await placeBet(p.id, towerEngine, { level: 'mittel' }, 1_000)
    const before = { profile: await load(p.id), stats: await loadStats(p.id), rounds: await listRounds(p.id, {}, 99), ledger: await listLedger(p.id, null, 99) }
    const { json, filename } = await exportProfile(p.id)
    expect(filename).toMatch(/^rasieren-zo-\d{4}-\d\d-\d\d\.json$/)
    await deleteProfile(p.id)
    await fresh('Platzhalter')
    const restored = await importProfile(parseBackup(json), 'replace')
    expect(restored).toEqual(before.profile)
    expect(await loadStats(p.id)).toEqual(before.stats)
    const strip = <T extends { id?: number }>(list: T[]): unknown[] => list.map(({ id: _i, ...rest }) => ({ ...rest, seedId: 0, roundId: 0 }))
    expect(strip(await listRounds(p.id, {}, 99))).toEqual(strip(before.rounds))
    expect(strip(await listLedger(p.id, null, 99))).toEqual(strip(before.ledger))
    expect((await loadOpenRound(p.id, towerEngine))!.state).toEqual(open.state)
    await checkBooks(p.id)
  })

  it('legt bei Bedarf ein zweites Profil mit neuem Namen an', async () => {
    const p = await fresh('Mia')
    const data = parseBackup((await exportProfile(p.id)).json)
    expect(await code(importProfile(data, 'new'))).toBe('rule')
    const copy = await importProfile(data, 'new', freeName('Mia', ['Mia']))
    expect(copy).toMatchObject({ name: 'Mia 2', balance: 100_000 })
    expect(copy.id).not.toBe(p.id)
    await topUp(copy.id, 500)
    expect((await load(p.id)).balance).toBe(100_000)
    expect(freeName('12345678901234567890', ['12345678901234567890'])).toBe('123456789012345678 2')
  })

  it('lehnt defekte Dateien ab, ohne etwas zu ändern', async () => {
    const p = await fresh()
    const { json } = await exportProfile(p.id)
    const reject = (text: string): void => expect(() => parseBackup(text)).toThrow(PlayError)
    reject('')
    reject('{}')
    reject(json.replace('"balance":100000', '"balance":999999'))
    reject(json.slice(0, -10))
    reject(json.replace('"version":1', '"version":2'))
    expect(await listProfiles()).toHaveLength(1)
  })
  it('lehnt auch Dateien mit gültiger Prüfsumme und unpassendem Inhalt ab', async () => {
    const p = await fresh()
    for (let i = 0; i < 3; i++) await placeBet(p.id, diceEngine, { chance: 5000, direction: 'under' }, 100)
    await rotateSeed(p.id)
    await placeBet(p.id, minesEngine, { mines: 3 }, 100)
    const { json } = await exportProfile(p.id)
    expect(() => parseBackup(json)).not.toThrow()
    type Data = ReturnType<typeof parseBackup>
    const changes: Record<string, (d: Data) => void> = {
      'Zeit als Text': (d) => { d.ledger[0]!.time = 'gestern' as never },
      'unbekanntes Spiel': (d) => { d.rounds[0]!.gameId = 'poker' as never },
      'fehlende Optionen': (d) => { delete (d.rounds.at(-1)! as { options?: unknown }).options },
      'unmögliche Aktion in offener Runde': (d) => { d.rounds.at(-1)!.actions = [{ type: 'open', index: 99 }] },
      'letzte Buchung passt nicht': (d) => { d.ledger.at(-1)!.balanceAfter++ },
      'zwei offene Runden im selben Spiel': (d) => { d.rounds.push({ ...d.rounds.at(-1)!, id: 9999, nonce: 0 }) },
      'Nonce doppelt': (d) => { d.rounds[1]!.nonce = d.rounds[0]!.nonce },
      'Zähler zu klein': (d) => { d.seeds[0]!.nextNonce = 1 },
      'aktives Seed-Paar aufgedeckt': (d) => { d.seeds.at(-1)!.revealedAt = 1 },
      'Client-Seed mit Doppelpunkt': (d) => { d.seeds.at(-1)!.clientSeed = 'a:b' },
      'negativer Einsatz': (d) => { d.rounds[0]!.stake = -100 },
      'unbekannte Buchungsart': (d) => { d.ledger[0]!.type = 'bonus' as never },
      'Lautstärke als Text': (d) => { d.profile.settings.effects = 'laut' as never },
      'fremder Favorit': (d) => { d.profile.favorites = ['poker' as never] },
      'Avatar außerhalb': (d) => { d.profile.avatar = 99 },
    }
    for (const [what, change] of Object.entries(changes)) {
      const file = JSON.parse(json) as { data: Data; checksum: string; version: number }
      change(file.data)
      file.checksum = sha256Hex(JSON.stringify(file.data))
      expect(() => parseBackup(JSON.stringify(file)), what).toThrow('beschädigt')
    }
    expect(() => parseBackup(json.replace('"version":1', '"version":0'))).toThrow('beschädigt')
    // Ein falscher Zähler schadet nicht, er wird aus den Runden neu bestimmt
    const file = JSON.parse(json) as { data: Data; checksum: string }
    file.data.profile.doneRounds = 1e9
    file.checksum = sha256Hex(JSON.stringify(file.data))
    expect(parseBackup(JSON.stringify(file)).profile.doneRounds).toBe(3)
  })
})
