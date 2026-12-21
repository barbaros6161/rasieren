import { describe, expect, it } from 'vitest'
import type { RandomSource } from '../core/fairness/stream.ts'
import { S1_WEIGHTS } from './slot-nachtgarten/config.ts'
import { evaluateGarden, gardenEngine } from './slot-nachtgarten/engine.ts'
import { S2_FREE_SPINS, S2_LINES, S2_MULT, S2_PAY, S2_SCATTER, S2_SCATTER_PAY, S2_WEIGHTS, S2_WILD, S2_WILD_PAY } from './slot-tiefsee/config.ts'
import { evaluateSea, seaEngine } from './slot-tiefsee/engine.ts'
import { S3_CAP } from './slot-vulkanschmiede/config.ts'
import { evaluateForge, forgeEngine } from './slot-vulkanschmiede/engine.ts'

/** Schneller Zufall für Simulationen; die Spiellogik ist dieselbe wie in der App */
const fast: RandomSource = {
  nextU32: () => Math.floor(Math.random() * 2 ** 32),
  nextInt: (n) => Math.floor(Math.random() * n),
  sample: () => [],
}
const total = (w: readonly number[]): number => w.reduce((a, b) => a + b, 0)

describe('Nachtgarten', () => {
  it('hat exakt 95,82 % RTP und 40,3 % Trefferquote', () => {
    const p = S1_WEIGHTS.map((w) => w / total(S1_WEIGHTS))
    const grid = Array.from({ length: 9 }, () => 0)
    let rtp = 0
    let hit = 0
    let over = 0
    const walk = (i: number, q: number): void => {
      if (i === 9) {
        let pay = 0
        for (const w of evaluateGarden(grid)) pay += w.pay
        rtp += (q * pay) / 100
        if (pay > 0) hit += q
        if (pay > 100) over += q
        return
      }
      // Mittlere Zeile und Diagonalen teilen sich Zellen, deshalb volle Aufzählung über 7^9 Felder in Blöcken
      for (let s = 0; s < 7; s++) {
        grid[i] = s
        walk(i + 1, q * p[s]!)
      }
    }
    walk(0, 1)
    expect((rtp * 100).toFixed(2)).toBe('95.82')
    expect((hit * 100).toFixed(1)).toBe('40.3')
    expect((over * 100).toFixed(1)).toBe('26.1')
  }, 180_000)
})

describe('Tiefsee', () => {
  it('hat exakt 96,16 % RTP', () => {
    const p = S2_WEIGHTS.map((w) => w / total(S2_WEIGHTS))
    // Alle Linien sind gleich wahrscheinlich, deshalb genügt die mittlere Reihe
    let line = 0
    const cells = [0, 0, 0, 0, 0]
    const walk = (i: number, q: number): void => {
      if (i === 5) {
        let w = 0
        while (w < 5 && cells[w] === S2_WILD) w++
        let best = w >= 3 ? S2_WILD_PAY[w - 3]! : 0
        const s = cells[w]
        if (s !== undefined && s !== S2_SCATTER) {
          let n = w
          while (n < 5 && (cells[n] === s || cells[n] === S2_WILD)) n++
          if (n >= 3) best = Math.max(best, S2_PAY[s]![n - 3]!)
        }
        line += (q * best) / 100
        return
      }
      for (let s = 0; s < 9; s++) {
        cells[i] = s
        walk(i + 1, q * p[s]!)
      }
    }
    walk(0, 1)
    const C = (n: number, k: number): number => {
      let r = 1
      for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
      return r
    }
    const ps = p[S2_SCATTER]!
    let trigger = 0
    let scatter = 0
    for (let k = 3; k <= 15; k++) {
      const q = C(15, k) * ps ** k * (1 - ps) ** (15 - k)
      trigger += q
      scatter += (q * S2_SCATTER_PAY[Math.min(k, 5) - 3]!) / 100
    }
    const lines = line * S2_LINES.length
    const free = (trigger * S2_FREE_SPINS) / (1 - S2_FREE_SPINS * trigger)
    const rtp = lines + scatter + free * (S2_MULT * lines + scatter)
    expect((rtp * 100).toFixed(2)).toBe('96.16')
    expect(Math.round(1 / trigger)).toBe(107)
  })

  it('wertet Linien, Wilds und Scatter richtig aus', () => {
    const grid = Array.from({ length: 15 }, () => 3)
    grid[1] = S2_WILD
    expect(evaluateSea(grid).find((w) => w.line === 0)).toMatchObject({ symbol: 3, count: 5, pay: S2_PAY[3]![2] })
    // Drei Perlen vor einem Scatter zahlen als Perlen
    const pearls = Array.from({ length: 15 }, (_, i) => (i % 3 === 1 ? (i < 9 ? S2_WILD : S2_SCATTER) : i % 7))
    expect(evaluateSea(pearls).find((w) => w.line === 0)).toMatchObject({ symbol: S2_WILD, count: 3, pay: 800 })
  })

  it('verdreifacht Liniengewinne in Freispielen, aber keine Scatter-Gewinne', () => {
    for (let i = 0; i < 20_000; i++) {
      const s = seaEngine.start({}, 100, fast)
      for (const spin of s.spins) {
        const lines = spin.wins.reduce((a, w) => a + w.pay, 0)
        expect(spin.pay).toBe(lines * (spin.free ? 3 : 1) + spin.scatterPay)
      }
      const awarded = s.spins.reduce((a, x) => a + x.awarded, 0)
      expect(s.spins.length - 1).toBe(Math.min(200, awarded))
    }
  })
})

describe('Vulkanschmiede', () => {
  it('zählt Gewinnwege mit Wilds und räumt die richtigen Zellen ab', () => {
    // Walze 1: zweimal Zange; Walze 2: Zange + Funke; Walze 3: Funke; Walze 4: nichts Passendes
    const grid = [1, 1, 9, 1, 8, 4, 8, 5, 6, 2, 2, 3, 0, 0, 0]
    const { wins, cleared } = evaluateForge(grid)
    expect(wins).toEqual([{ symbol: 1, reels: 3, ways: 4, pay: 20 }])
    expect(cleared).toEqual([0, 1, 3, 4, 6])
  })

  it('zahlt nie über der Obergrenze und erhöht den Multiplikator einmal je Lawine', () => {
    for (let i = 0; i < 100_000; i++) {
      const s = forgeEngine.start({}, 100, fast)
      expect(s.total).toBeLessThanOrEqual(S3_CAP)
      let mult = 5
      for (const spin of s.spins)
        spin.cascades.forEach((c, n) => {
          expect(c.mult).toBe(spin.free ? mult : [1, 2, 3, 5, 10][Math.min(n, 4)])
          if (spin.free) mult += 2
        })
      for (const spin of s.spins) for (const reel of [0, 1, 2, 12, 13, 14]) expect(spin.final[reel]).not.toBe(8)
    }
  })
})

describe('Slots: grobe Gegenprobe der App-Logik', () => {
  it('liegt in 400.000 Spins im erwarteten Bereich', () => {
    const N = 400_000
    let garden = 0
    let sea = 0
    let forgeHits = 0
    for (let i = 0; i < N; i++) {
      garden += gardenEngine.start({}, 100, fast).total
      sea += seaEngine.start({}, 100, fast).total
      forgeHits += forgeEngine.start({}, 100, fast).total > 0 ? 1 : 0
    }
    // Toleranz: gut 5 Standardfehler
    expect(Math.abs(garden / N / 100 - 0.9582)).toBeLessThan(0.02)
    expect(Math.abs(sea / N / 100 - 0.9616)).toBeLessThan(0.04)
    expect(Math.abs(forgeHits / N - 0.3244)).toBeLessThan(0.005)
  })
})
