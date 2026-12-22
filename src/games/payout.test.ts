import { describe, expect, it } from 'vitest'
import { LEVELS } from '../core/engine/levels.ts'
import type { GameEngine, LadderStatus } from '../core/engine/types.ts'
import { FairStream, type RandomSource } from '../core/fairness/stream.ts'
import ref from './spec-reference.json'
import { baccaratEngine } from './baccarat/engine.ts'
import { coinsEngine } from './coins/engine.ts'
import { crashEngine } from './crash/engine.ts'
import { diceEngine } from './dice/engine.ts'
import { hiloEngine } from './hilo/engine.ts'
import { kenoEngine } from './keno/engine.ts'
import { limboEngine } from './limbo/engine.ts'
import { minesEngine } from './mines/engine.ts'
import { overflowEngine } from './overflow/engine.ts'
import { parcoursEngine } from './parcours/engine.ts'
import { penaltyEngine } from './penalty/engine.ts'
import { plinkoEngine } from './plinko/engine.ts'
import { rouletteEngine } from './roulette/engine.ts'
import { rpsEngine, type Hand } from './rps/engine.ts'
import { towerEngine } from './tower/engine.ts'
import { WHEEL_SEGMENTS } from './wheel/config.ts'
import { wheelEngine } from './wheel/engine.ts'

/*
 * Prüft, was wirklich gutgeschrieben wird: Runden laufen durch die Engine, die erwartete Auszahlung
 * stammt aus den Tabellen der Spec oder aus hier noch einmal notierten Regeln.
 */
const STAKE = 1_234
const ROUNDS = 400
const stream = (nonce: number): FairStream => new FairStream('ab'.repeat(32), 'auszahlung', nonce)
/** Auszahlung in Hundertsteln, times = Multiplikator in Hundertsteln */
const pays = (times: number, stake = STAKE): number => Math.floor((stake * times) / 100)
const row = (table: (number | null)[][], step: number): (number | null)[] => table.find((r) => r[0] === step)!.slice(1)

/** Spielt Runden und zählt Gewinne und Verluste. Beides muss vorkommen, sonst prüft der Test nichts. */
function both(play: (nonce: number) => { payout: number; expected: number }, rounds = ROUNDS): void {
  const seen = { won: 0, lost: 0 }
  for (let n = 0; n < rounds; n++) {
    const { payout, expected } = play(n)
    expect(payout, `Runde ${n}`).toBe(expected)
    seen[expected > 0 ? 'won' : 'lost']++
  }
  expect(seen.won, 'gewonnene Runden').toBeGreaterThan(0)
  expect(seen.lost, 'verlorene Runden').toBeGreaterThan(0)
}

describe('Auszahlung der Sofortspiele', () => {
  it('Dice', () => {
    both((n) => {
      const direction = n % 2 ? 'over' : 'under'
      const s = diceEngine.start({ chance: 4950, direction }, STAKE, stream(n))
      const won = direction === 'under' ? s.roll <= 4949 : s.roll >= 5050
      return { payout: diceEngine.payout(s), expected: won ? STAKE * 2 : 0 }
    })
  })
  it('Limbo', () => {
    both((n) => {
      const s = limboEngine.start({ target: 253 }, STAKE, stream(n))
      return { payout: limboEngine.payout(s), expected: s.result >= 253 ? pays(253) : 0 }
    })
  })
  it('Plinko', () => {
    for (const [rows, risk, table] of ref.plinko as [8 | 12 | 16, (typeof LEVELS)[number], number[]][])
      for (let n = 0; n < 60; n++) {
        const s = plinkoEngine.start({ rows, risk }, STAKE, stream(n))
        const right = s.path.filter((x) => x === 1).length
        expect(plinkoEngine.payout(s)).toBe(pays(table[Math.abs(right - rows / 2)]!))
      }
  })
  it('Keno', () => {
    const risks = ['leicht', 'mittel', 'schwer'] as const
    both((n) => {
      const i = n % 3
      const picks = [3, 7, 21, 40].slice(0, 1 + (n % 4))
      const s = kenoEngine.start({ picks, risk: risks[i] as never }, STAKE, stream(n))
      const hits = picks.filter((x) => s.drawn.includes(x)).length
      const table = (ref.keno[i] as [number, number[], string][]).find((r) => r[0] === picks.length)![1]
      return { payout: kenoEngine.payout(s), expected: pays(table[hits]!) }
    })
  })
  it('Glücksrad', () => {
    for (const segments of WHEEL_SEGMENTS) {
      let paid = 0
      for (let i = 0; i < segments; i++) {
        const source: RandomSource = { nextU32: () => 0, nextInt: () => i, sample: () => [] }
        paid += wheelEngine.payout(wheelEngine.start({ risk: 'mittel', segments }, 10_000, source))
      }
      expect(paid).toBe(99 * 100 * segments)
    }
  })
  it('Münzwurf', () => {
    both((n) => {
      const side = n % 2 ? 'griff' : 'klinge'
      const s = coinsEngine.start({ count: 3, side, min: 2 }, STAKE, stream(n))
      return { payout: coinsEngine.payout(s), expected: s.coins.filter((c) => c === side).length >= 2 ? pays(row(ref.muenze, 3)[1]!) : 0 }
    })
  })
  it('Roulette', () => {
    const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
    both((n) => {
      const s = rouletteEngine.start({ bets: { n17: 100, rot: 250, 'split:1-2': 75 } }, 425, stream(n))
      const expected = (s.number === 17 ? 3_600 : 0) + (red.includes(s.number) ? 500 : 0) + (s.number === 1 || s.number === 2 ? 1_350 : 0)
      return { payout: rouletteEngine.payout(s), expected }
    })
  })
  it('Baccarat', () => {
    const points = (cards: { rank: number }[]): number => cards.reduce((a, c) => a + (c.rank > 9 ? 0 : c.rank), 0) % 10
    const winners = new Set<string>()
    for (let n = 0; n < ROUNDS; n++) {
      const s = baccaratEngine.start({ bets: { spieler: 100, bank: 333, gleich: 50 } }, 483, stream(n))
      const p = points(s.player)
      const b = points(s.banker)
      // Bank zahlt 1,95× und wird abgerundet, bei Unentschieden kommen Spieler und Bank zurück
      expect(baccaratEngine.payout(s)).toBe(p > b ? 200 : p < b ? 649 : 500 + 100 + 333)
      winners.add(s.winner)
    }
    expect(winners.size).toBe(3)
  })
})

describe('Auszahlung der Leiterspiele', () => {
  /** Steigt nach `goal` Schritten aus. table: Zeilen der Spec in Hundertsteln */
  function climb<O, S extends { status: LadderStatus }, A>(engine: GameEngine<O, S, A>, options: O, step: A, cashout: A, goal: number, times: number): void {
    both((n) => {
      const random = stream(n)
      let s = engine.start(options, STAKE, random)
      for (let i = 0; i < goal && s.status === 'open'; i++) {
        expect(engine.payout(s), 'offene Runden zahlen nichts').toBe(0)
        s = engine.act(s, step, random)
      }
      if (s.status === 'open') s = engine.act(s, cashout, random)
      return { payout: engine.payout(s), expected: s.status === 'won' ? pays(times) : 0 }
    })
  }
  const cashout = { type: 'cashout' } as const
  it('Turm, Elfmeter, Überlauf, Parcours', () => {
    LEVELS.forEach((level, i) => {
      climb(towerEngine, { level }, { type: 'pick', field: 1 }, cashout, 2, row(ref.turm, 2)[i]!)
      climb(penaltyEngine, { level }, { type: 'shoot', zone: 3 }, cashout, 2, row(ref.elfmeter, 2)[i]!)
      climb(overflowEngine, { level }, { type: 'fill' }, cashout, 1, row(ref.ueberlauf, 1)[i]!)
      climb(parcoursEngine, { level }, { type: 'step' }, cashout, 3, row(ref.parcours, 3)[i]!)
    })
  })
  it('zahlt am Ende der Leiter von selbst', () => {
    climb(towerEngine, { level: 'leicht' }, { type: 'pick', field: 0 }, cashout, 10, row(ref.turm, 10)[0]!)
    climb(penaltyEngine, { level: 'leicht' }, { type: 'shoot', zone: 0 }, cashout, 8, row(ref.elfmeter, 8)[0]!)
  })
  it('Mines', () => {
    ref.mines.mines.forEach((mines, i) => {
      if (mines === 24) return
      both((n) => {
        let s = minesEngine.start({ mines }, STAKE, stream(n))
        for (const index of [0, 12, 24]) if (s.status === 'open') s = minesEngine.act(s, { type: 'open', index }, stream(n))
        if (s.status === 'open') s = minesEngine.act(s, cashout, stream(n))
        const safe = ![0, 12, 24].some((x) => s.positions.includes(x))
        return { payout: minesEngine.payout(s), expected: safe ? pays(row(ref.mines.rows, 3)[i]!) : 0 }
      })
    })
  })
  it('Schere, Stein, Papier', () => {
    const beats: Record<Hand, Hand> = { 0: 2, 1: 0, 2: 1 }
    both((n) => {
      const random = stream(n)
      let s = rpsEngine.start({}, STAKE, random)
      while (s.status === 'open' && s.wins < 2) s = rpsEngine.act(s, { type: 'throw', hand: (n % 3) as Hand }, random)
      const lost = s.duels.some((d) => beats[d.theirs] === d.mine)
      if (s.status === 'open') s = rpsEngine.act(s, cashout, random)
      return { payout: rpsEngine.payout(s), expected: lost ? 0 : pays(396) }
    })
  })
  it('Höher oder Tiefer', () => {
    both((n) => {
      const random = stream(n)
      let s = hiloEngine.start({}, STAKE, random)
      let ways = 1
      for (let i = 0; i < 2 && s.status === 'open'; i++) {
        const open = s.steps.at(-1)!.card.rank
        ways *= open === 1 || open === 13 ? 12 : 14 - open
        s = hiloEngine.act(s, { type: 'guess', side: 'a' }, random)
      }
      const [first, second, third] = s.steps.map((x) => x.card.rank)
      const hit = (from: number, to: number): boolean => (from === 1 ? to > 1 : from === 13 ? to < 13 : to >= from)
      const won = hit(first!, second!) && third !== undefined && hit(second!, third)
      if (s.status === 'open') s = hiloEngine.act(s, cashout, random)
      return { payout: hiloEngine.payout(s), expected: won ? pays(Math.floor((99 * 169) / ways)) : 0 }
    })
  })
  it('Crash', () => {
    both((n) => {
      const byHand = n % 2 === 0
      const s = crashEngine.start({ auto: byHand ? null : 150 }, STAKE, stream(n))
      const done = crashEngine.act(s, byHand ? { type: 'cashout', at: 220 } : { type: 'settle' }, stream(n))
      const target = byHand ? 220 : 150
      return { payout: crashEngine.payout(done), expected: s.crashAt >= target ? pays(target) : 0 }
    })
  })
})
