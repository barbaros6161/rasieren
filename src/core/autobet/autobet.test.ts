import { describe, expect, it } from 'vitest'
import { afterRound, changeStakes, DEFAULT_AUTO, type AutoConfig } from './autobet.ts'

const one = (v: number) => ({ stake: v })
const config = (c: Partial<AutoConfig>): AutoConfig => ({ ...DEFAULT_AUTO, rounds: null, ...c })

describe('Auto-Bet', () => {
  it('rundet ab und bleibt mindestens bei 1,00', () => {
    expect(changeStakes(one(105), 5)).toEqual(one(110))
    expect(changeStakes(one(100), 100)).toEqual(one(200))
    expect(changeStakes(one(150), -50)).toEqual(one(100))
    expect(changeStakes(one(1000), 10)).toEqual(one(1100))
  })
  it('ändert mehrere Wetten einzeln oder gar nicht', () => {
    expect(changeStakes({ a: 100, b: 55 }, 10)).toEqual({ a: 110, b: 60 })
    expect(changeStakes({ a: 150, b: 1 }, -50)).toEqual({ a: 150, b: 1 })
    expect(changeStakes({ a: 80, b: 40 }, -50)).toEqual({ a: 80, b: 40 })
    // Auch eine einzelne Tischwette bleibt stehen, statt auf 1,00 zu fallen
    expect(changeStakes({ n7: 150 }, -50)).toEqual({ n7: 150 })
  })
  it('lässt den Einsatz bei Gleichstand stehen', () => {
    const c = config({ onLoss: { mode: 'change', percent: 100 } })
    expect(afterRound(c, { played: 1, net: 0 }, 'even', one(400), one(100))).toEqual({ stakes: one(400) })
    expect(afterRound(c, { played: 1, net: -400 }, 'loss', one(400), one(100))).toEqual({ stakes: one(800) })
    expect(afterRound(c, { played: 1, net: 400 }, 'win', one(400), one(100))).toEqual({ stakes: one(100) })
  })
  it('erlaubt genau den Höchsteinsatz und stoppt darüber', () => {
    const c = config({ onLoss: { mode: 'change', percent: 100 } })
    expect(afterRound(c, { played: 1, net: -1 }, 'loss', one(5_000_000), one(100))).toEqual({ stakes: one(10_000_000) })
    expect(afterRound(c, { played: 1, net: -1 }, 'loss', one(5_000_001), one(100))).toEqual({ stop: 'max-stake' })
  })
  it('stoppt nach Anzahl, Gewinn und Verlust', () => {
    expect(afterRound(config({ rounds: 3 }), { played: 3, net: 0 }, 'win', one(100), one(100))).toEqual({ stop: 'rounds' })
    expect(afterRound(config({ stopProfit: 500 }), { played: 1, net: 500 }, 'win', one(100), one(100))).toEqual({ stop: 'profit' })
    expect(afterRound(config({ stopLoss: 500 }), { played: 1, net: -500 }, 'loss', one(100), one(100))).toEqual({ stop: 'loss' })
    expect(afterRound(config({ stopLoss: 500 }), { played: 1, net: -499 }, 'loss', one(100), one(100))).toEqual({ stakes: one(100) })
  })
})
