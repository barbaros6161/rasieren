import { describe, expect, it } from 'vitest'
import { LEVELS, type Level } from '../core/engine/levels.ts'
import { FairStream, limboHundredths, sha256Hex } from '../core/fairness/stream.ts'
import ref from './spec-reference.json'
import { chanceForMult, diceEngine, diceMult, diceWins } from './dice/engine.ts'
import { minesMult } from './mines/engine.ts'
import { plinkoEngine, plinkoSlotMult } from './plinko/engine.ts'
import { PLINKO_ROWS, PLINKO_TABLE, type PlinkoRows } from './plinko/config.ts'
import { KENO_RISKS, KENO_TABLE } from './keno/config.ts'
import { kenoEngine, kenoMult } from './keno/engine.ts'
import { WHEEL_PARTS, WHEEL_RING, WHEEL_RISKS, WHEEL_SEGMENTS } from './wheel/config.ts'
import { coinsMult } from './coins/engine.ts'
import { TOWER_FLOORS, TOWER_RULES, towerMult } from './tower/engine.ts'
import { penaltyMult, PENALTY_COVERED } from './penalty/engine.ts'
import { OVERFLOW_CHANCES, overflowMult } from './overflow/engine.ts'
import { parcoursMult, PARCOURS_TRAPS } from './parcours/engine.ts'
import { rpsMult } from './rps/engine.ts'
import { hiloChoices, hiloHit, hiloMult } from './hilo/engine.ts'
import { ROULETTE_BETS, rouletteEngine } from './roulette/engine.ts'
import { BACCARAT_PAYS, bankerDraws } from './baccarat/engine.ts'
import { crashTime, crashValue } from './crash/engine.ts'
import { limboEngine } from './limbo/engine.ts'
import { minesEngine } from './mines/engine.ts'

const C = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return Math.round(r)
}
/** RTP in Prozent, gerundet auf zwei Nachkommastellen */
const pct = (x: number): string => (x * 100).toFixed(2)
const range = (values: number[]): string => `${pct(Math.min(...values))}–${pct(Math.max(...values))}`
const specRange = (name: keyof typeof ref.rtp): string => ref.rtp[name].replace(/,/g, '.').replace(' %', '')
/** Vergleicht eine Leitertabelle der Spec Zelle für Zelle, Werte in Hundertsteln */
const checkLadder = (rows: (number | null)[][], mult: (level: Level, step: number) => number): void => {
  for (const [step, ...cells] of rows)
    cells.forEach((cell, i) => {
      if (cell !== null) expect(mult(LEVELS[i]!, step!), `${LEVELS[i]} ${step}`).toBe(cell * 100)
    })
}

describe('Zufall (Spec 9.4)', () => {
  const seed = '0123456789abcdef'.repeat(4)
  const at = (nonce: number): FairStream => new FairStream(seed, 'rasieren-test', nonce)

  it('erfüllt alle Testvektoren', () => {
    expect(sha256Hex(seed)).toBe('a8ae6e6ee929abea3afcfc5258c8ccd6f85273e0d4626d26c7279f3250f77c8e')
    const s = at(0)
    expect(Array.from({ length: 9 }, () => s.nextU32())).toEqual([
      2160319914, 3404307876, 3465544997, 2250191799, 355164260, 1299590695, 2383915152, 1047061751, 443884726,
    ])
    expect([0, 1, 2].map((n) => diceEngine.start({ chance: 5000, direction: 'under' }, 100, at(n)).roll)).toEqual([5029, 378, 7636])
    expect([0, 1, 2].map((n) => limboEngine.start({ target: 200 }, 100, at(n)).result)).toEqual([199, 102, 418])
    expect([0, 1, 2].map((n) => rouletteEngine.start({ bets: { rot: 100 } }, 100, at(n)).number)).toEqual([18, 1, 28])
    expect(minesEngine.start({ mines: 3 }, 100, at(0)).positions).toEqual([12, 20, 1])
    expect(kenoEngine.start({ picks: [1], risk: 'leicht' }, 100, at(0)).drawn).toEqual([21, 32, 33, 23, 7, 16, 25, 6, 12, 30])
    const plinko = plinkoEngine.start({ rows: 16, risk: 'leicht' }, 100, at(0))
    expect(plinko.path.join('')).toBe('1111001001101110')
    expect(plinko.slot).toBe(10)
  })
})

describe('Auszahlungstabellen', () => {
  it('Dice: Ganzzahlregel, Beispiele und RTP', () => {
    expect([9800, 5000, 55, 1].map(diceMult)).toEqual([10_102, 19_800, 1_800_000, 99_000_000])
    expect(diceWins(9196, { chance: 804, direction: 'over' })).toBe(true)
    expect(diceWins(9195, { chance: 804, direction: 'over' })).toBe(false)
    const rtp = Array.from({ length: 9800 }, (_, i) => ((i + 1) / 10_000) * (diceMult(i + 1) / 10_000))
    expect(range(rtp)).toBe(specRange('Dice'))
    for (const c of [1, 2, 55, 804, 4950, 9800]) expect(chanceForMult(diceMult(c))).toBe(c)
  })

  it('Limbo und Crash: RTP an Randwerten und Stichproben', () => {
    const chance = (target: number): number => Math.floor((99 * 2 ** 32) / target) / 2 ** 32
    const targets = [101, 102, 150, 200, 1000, 12_345, 1_000_000, 42_954_011, 99_976_902, 100_000_000]
    const rtp = targets.map((t) => (chance(t) * t) / 100)
    expect(range(rtp)).toBe(specRange('Limbo'))
    // Die Grenze im Zufallswert stimmt mit der Formel überein
    for (const t of targets) {
      const first = 2 ** 32 - Math.floor((99 * 2 ** 32) / t)
      expect(limboHundredths(first)).toBeGreaterThanOrEqual(t)
      expect(limboHundredths(first - 1)).toBeLessThan(t)
    }
  })

  it('Crash: Verlauf der Kurve', () => {
    expect(crashTime(200) / 1000).toBeCloseTo(11.55, 2)
    expect(crashTime(1000) / 1000).toBeCloseTo(38.38, 2)
    expect(crashValue(0)).toBe(100)
    for (const h of [101, 150, 200, 1234, 99_999]) expect(crashValue(crashTime(h))).toBe(h)
  })

  it('Mines: Referenztabelle, Testwerte und RTP', () => {
    for (const [k, ...cells] of ref.mines.rows)
      cells.forEach((cell, i) => cell !== null && expect(minesMult(ref.mines.mines[i]!, k!)).toBe(cell * 100))
    const extra = [[1, 20, 495], [2, 19, 1980], [4, 13, 2530], [5, 18, 250_470], [7, 18, 47_589_300], [20, 1, 495], [12, 13, 514_829_700]]
    for (const [m, k, want] of extra) expect(minesMult(m!, k!), `${m}/${k}`).toBe(want! * 100)
    const rtp: number[] = []
    for (let m = 1; m <= 24; m++) for (let k = 1; k <= 25 - m; k++) rtp.push((minesMult(m, k) / 10_000) * (C(25 - m, k) / C(25, k)))
    expect(range(rtp)).toBe(specRange('Mines'))
  })

  it('Plinko', () => {
    const rtp: number[] = []
    for (const [rows, risk, table, want] of ref.plinko as [PlinkoRows, Level, number[], string][]) {
      expect(PLINKO_TABLE[rows][risk]).toEqual(table)
      const value = Array.from({ length: rows + 1 }, (_, k) => (plinkoSlotMult(rows, risk, k) / 10_000) * (C(rows, k) / 2 ** rows)).reduce((a, b) => a + b)
      expect(`${pct(value).replace('.', ',')} %`).toBe(want)
      rtp.push(value)
    }
    expect(rtp).toHaveLength(PLINKO_ROWS.length * 4)
    expect(range(rtp)).toBe(specRange('Plinko'))
  })

  it('Keno', () => {
    const rtp: number[] = []
    KENO_RISKS.forEach((risk, i) => {
      for (const [n, table, want] of ref.keno[i] as [number, number[], string][]) {
        expect(KENO_TABLE[risk][n - 1]).toEqual(table)
        const value = table.reduce((a, _m, h) => a + ((kenoMult(risk, n, h) / 10_000) * C(n, h) * C(40 - n, 10 - h)) / C(40, 10), 0)
        expect(`${pct(value).replace('.', ',')} %`).toBe(want)
        rtp.push(value)
      }
    })
    expect(rtp).toHaveLength(30)
    expect(range(rtp)).toBe(specRange('Keno'))
  })

  it('Glücksrad: jede Einstellung hat genau 99 %', () => {
    for (const risk of WHEEL_RISKS)
      for (const n of WHEEL_SEGMENTS) {
        const ring = WHEEL_RING[risk][n]
        expect(ring).toHaveLength(n)
        for (const [mult, count] of WHEEL_PARTS[risk][n]) expect(ring.filter((x) => x === mult)).toHaveLength(count)
        expect(ring.reduce((a, b) => a + b, 0)).toBe(99 * n)
        if (risk === 'schwer') continue
        // Gleiche Werte liegen auseinander: Nullen höchstens zu zweit, alles andere einzeln
        ring.forEach((x, i) => {
          const next = [ring[(i + 1) % n], ring[(i + 2) % n]]
          expect(x === next[0] && (x !== 0 || x === next[1]), `${risk} ${n}, Segment ${i}`).toBe(false)
        })
      }
  })

  it('Münzwurf', () => {
    const rtp: number[] = []
    for (const [n, ...cells] of ref.muenze)
      cells.forEach((cell, i) => {
        const min = i + 1
        const mult = coinsMult(n!, min)
        expect(mult, `${n} Münzen, mindestens ${min}`).toBe(cell === null ? null : cell! * 100)
        if (mult === null) return
        let p = 0
        for (let k = min; k <= n!; k++) p += C(n!, k) / 2 ** n!
        rtp.push((mult / 10_000) * p)
      })
    expect(range(rtp)).toBe(specRange('Münzwurf'))
  })

  it('Turm, Elfmeter, Überlauf, Parcours', () => {
    checkLadder(ref.turm, towerMult)
    checkLadder(ref.elfmeter, penaltyMult)
    checkLadder(ref.ueberlauf, overflowMult)
    checkLadder(ref.parcours, parcoursMult)
    const rtp = { Turm: [] as number[], Elfmeter: [] as number[], Überlauf: [] as number[], Parcours: [] as number[] }
    for (const level of LEVELS) {
      for (let i = 1; i <= TOWER_FLOORS; i++) rtp.Turm.push((towerMult(level, i) / 10_000) * (TOWER_RULES[level].safe / TOWER_RULES[level].fields) ** i)
      for (let i = 1; i <= 8; i++) rtp.Elfmeter.push((penaltyMult(level, i) / 10_000) * ((5 - PENALTY_COVERED[level]) / 5) ** i)
      let p = 1
      OVERFLOW_CHANCES[level].forEach((c, i) => {
        p *= c / 100
        rtp.Überlauf.push((overflowMult(level, i + 1) / 10_000) * p)
      })
      const d = PARCOURS_TRAPS[level]
      for (let i = 1; i <= 20 - d; i++) rtp.Parcours.push((parcoursMult(level, i) / 10_000) * (C(20 - i, d) / C(20, d)))
    }
    for (const name of ['Turm', 'Elfmeter', 'Überlauf', 'Parcours'] as const) expect(range(rtp[name]), name).toBe(specRange(name))
  })

  it('Schere, Stein, Papier: genau 99 %', () => {
    for (let n = 1; n <= 20; n++) expect((rpsMult(n) / 10_000) * 0.5 ** n).toBeCloseTo(0.99, 12)
    expect(rpsMult(20)).toBe(10_380_902_400)
  })

  it('Höher oder Tiefer: alle Folgen bis 4 Tipps', () => {
    for (let rank = 1; rank <= 13; rank++)
      for (const side of ['a', 'b'] as const) {
        const hits = Array.from({ length: 13 }, (_, i) => i + 1).filter((next) => hiloHit(rank, next, side)).length
        expect(hits).toBe(hiloChoices(rank)[side].ways)
      }
    const rtp: number[] = []
    const walk = (num: bigint, hits: number): void => {
      if (hits > 0) rtp.push((hiloMult(num, hits) / 10_000) * (Number(num) / 13 ** hits))
      if (hits < 4) for (let w = 1; w <= 12; w++) walk(num * BigInt(w), hits + 1)
    }
    walk(1n, 0)
    expect(range(rtp)).toBe(specRange('Höher oder Tiefer'))
  })

  it('Roulette: jede Wette hat 97,30 %', () => {
    for (const [key, bet] of ROULETTE_BETS) expect(pct((bet.pays * bet.numbers.length) / 37), key).toBe('97.30')
    const kinds = [...ROULETTE_BETS.keys()].map((k) => k.replace(/[\d:-]+/g, ''))
    const count = (kind: string): number => kinds.filter((k) => k === kind).length
    expect([count('n'), count('split'), count('reihe'), count('ecke'), count('doppel'), count('trio'), count('vier')]).toEqual([37, 60, 12, 22, 11, 2, 1])
  })

  it('Baccarat: exakte Chancen mit 8 Decks', () => {
    const left = [128, ...Array.from({ length: 9 }, () => 32)]
    let cards = 416
    const chance = { spieler: 0, bank: 0, gleich: 0 }
    const each = (p: number, next: (value: number, p: number) => void): void => {
      for (let v = 0; v < 10; v++) {
        const q = (p * left[v]!) / cards
        left[v]!--
        cards--
        next(v, q)
        left[v]!++
        cards++
      }
    }
    const end = (player: number, bank: number, p: number): void => {
      chance[player > bank ? 'spieler' : player < bank ? 'bank' : 'gleich'] += p
    }
    each(1, (p1, a) => each(a, (b1, b) => each(b, (p2, c) => each(c, (b2, d) => {
      const player = (p1 + p2) % 10
      const bank = (b1 + b2) % 10
      if (player >= 8 || bank >= 8) return end(player, bank, d)
      if (player >= 6) return bankerDraws(bank, null) ? each(d, (v, e) => end(player, (bank + v) % 10, e)) : end(player, bank, d)
      each(d, (v, e) => {
        const next = (player + v) % 10
        if (bankerDraws(bank, v)) each(e, (w, f) => end(next, (bank + w) % 10, f))
        else end(next, bank, e)
      })
    }))))
    const times = (bet: keyof typeof BACCARAT_PAYS): number => BACCARAT_PAYS[bet] / 10_000
    expect(pct(chance.spieler * times('spieler') + chance.gleich)).toBe('98.76')
    expect(pct(chance.bank * times('bank') + chance.gleich)).toBe('98.94')
    expect(pct(chance.gleich * times('gleich'))).toBe('95.16')
  })
})
