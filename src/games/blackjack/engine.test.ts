import { describe, expect, it } from 'vitest'
import { RANK_LABEL, type Card } from '../../core/engine/cards.ts'
import { RuleError } from '../../core/engine/types.ts'
import type { RandomSource } from '../../core/fairness/stream.ts'
import { blackjackEngine as engine, total, type BlackjackAction, type BlackjackState, type BlackjackView } from './engine.ts'
import { bestMove, HARD, PAIRS, SOFT } from './strategy.ts'

const rank = (label: string): number => {
  const r = RANK_LABEL.indexOf(label)
  if (r < 1) throw new Error(`Unbekannte Karte: ${label}`)
  return r
}

/**
 * Gestellte Zufallsquelle: liefert der Reihe nach genau die genannten Karten.
 * Sie mischt den Schuh so mit wie drawCard und gibt die Stelle zurück, an der die gewünschte Karte gerade liegt.
 */
function rigged(cards: string): RandomSource & { left: () => number } {
  const wanted = cards.split(' ').map(rank)
  const shoe = Array.from({ length: 416 }, (_, i) => i)
  const never = (): never => { throw new Error('Blackjack zieht nur über nextInt') }
  return {
    nextU32: never,
    sample: never,
    nextInt(n) {
      const next = wanted.shift()
      if (next === undefined) throw new Error('Es wurden mehr Karten gezogen als erwartet')
      const pos = shoe.length - n
      const at = shoe.findIndex((card, i) => i >= pos && (card % 13) + 1 === next)
      ;[shoe[pos], shoe[at]] = [shoe[at]!, shoe[pos]!]
      return at - pos
    },
    left: () => wanted.length,
  }
}

const HIT: BlackjackAction = { type: 'hit' }
const STAND: BlackjackAction = { type: 'stand' }
const DOUBLE: BlackjackAction = { type: 'double' }
const SPLIT: BlackjackAction = { type: 'split' }
const TAKE: BlackjackAction = { type: 'insurance', take: true }
const DECLINE: BlackjackAction = { type: 'insurance', take: false }

/** Spielt eine Runde. Die genannten Karten müssen genau reichen: eine zu viel oder zu wenig ist ein Fehler. */
function round(cards: string, seats: number[], ...actions: BlackjackAction[]) {
  const stream = rigged(cards)
  let state = engine.start({ seats }, 0, stream)
  let stake = engine.stakeOf!({ seats })
  for (const action of actions) {
    stake += engine.extraStake(state, action)
    state = engine.act(state, action, stream)
  }
  expect(stream.left()).toBe(0)
  return { state, stake, stream, payout: engine.payout(state), view: engine.publicView(state) as BlackjackView }
}
const show = (cards: readonly Card[]): string => cards.map((c) => RANK_LABEL[c.rank]).join(' ')
const hands = (s: BlackjackState): string[][] => s.seats.map((seat) => seat.hands.map((h) => show(h.cards)))
const results = (s: BlackjackState) => s.seats.map((seat) => seat.hands.map((h) => h.result))

describe('Kartenausgabe und Reihenfolge', () => {
  it('gibt alle Plätze, Dealer offen, alle Plätze, Dealer verdeckt', () => {
    const { state, view } = round('2 3 4 5 6 7 8 9', [100, 200, 300])
    expect(hands(state)).toEqual([['2 6'], ['3 7'], ['4 8']])
    expect(show(state.dealer)).toBe('5 9')
    expect(view.dealer).toEqual([state.dealer[0], null])
    expect(view.dealerTotal).toBe(5)
  })

  it('spielt die Plätze von links nach rechts und geht nach dem Überkaufen weiter', () => {
    const stream = rigged('10 6 9 10 5 6 8 7 K')
    let s = engine.start({ seats: [100, 100, 100] }, 0, stream)
    expect([s.phase, s.seat]).toEqual(['play', 0])
    s = engine.act(s, STAND, stream)
    expect([s.phase, s.seat]).toEqual(['play', 1])
    s = engine.act(s, HIT, stream) // 6 6 K
    expect([s.phase, s.seat]).toEqual(['play', 2])
    s = engine.act(s, STAND, stream)
    expect(s.phase).toBe('done')
    expect(results(s)).toEqual([['loss'], ['bust'], ['push']])
    expect(engine.payout(s)).toBe(100)
  })

  it('überspringt Plätze mit Blackjack', () => {
    const { state } = round('A 5 7 K 6 8', [100, 100])
    expect([state.phase, state.seat]).toEqual(['play', 1])
  })

  it('beendet eine Hand mit 21 von selbst', () => {
    const { state, payout } = round('5 6 6 10 10 5', [1000], HIT)
    expect(results(state)).toEqual([['push']])
    expect(payout).toBe(1000)
  })

  it('verändert den übergebenen Zustand nicht', () => {
    const stream = rigged('8 6 8 10 3 2')
    const before = engine.start({ seats: [100] }, 0, stream)
    const copy = structuredClone(before)
    engine.act(before, SPLIT, stream)
    expect(before).toEqual(copy)
  })

  it('nimmt 1 bis 5 Plätze an und summiert die Einsätze', () => {
    expect(engine.validate({ seats: [] })).not.toBeNull()
    expect(engine.validate({ seats: [1, 1, 1, 1, 1, 1] })).not.toBeNull()
    expect(engine.validate({ seats: [0] })).not.toBeNull()
    expect(engine.validate({ seats: [100, 250, 300] })).toBeNull()
    expect(engine.stakeOf!({ seats: [100, 250, 300] })).toBe(650)
  })
})

describe('Blackjack', () => {
  it('zahlt 3:2, auf ganze Hundertstel abgerundet', () => {
    const { state, payout } = round('A 9 K 7', [1000])
    expect(results(state)).toEqual([['blackjack']])
    expect(payout).toBe(2500)
    expect(round('10 9 A 7', [101]).payout).toBe(252)
  })

  it('ist unentschieden gegen einen Blackjack des Dealers', () => {
    for (const { state, payout } of [round('A K D A', [1000]), round('A A B 10', [1000], DECLINE)]) {
      expect(results(state)).toEqual([['push']])
      expect(payout).toBe(1000)
    }
  })

  it('schlägt eine 21 des Dealers aus drei Karten', () => {
    const { state, payout } = round('A 9 5 K 7 6 10', [1000, 1000], STAND)
    expect(total(state.dealer).value).toBe(21)
    expect(results(state)).toEqual([['blackjack'], ['loss']])
    expect(payout).toBe(2500)
  })

  it('des Dealers unter einer Zehnerkarte beendet die Runde vor jeder Aktion', () => {
    const { state, payout, view } = round('10 9 K 10 9 A', [1000, 500])
    expect(state.phase).toBe('done')
    expect(results(state)).toEqual([['loss'], ['loss']])
    expect(payout).toBe(0)
    expect(view.dealer).toHaveLength(2)
  })
})

describe('Versicherung', () => {
  it('zahlt 2:1, wenn der Dealer Blackjack hat', () => {
    const { state, stake, payout } = round('10 A 9 K', [1000], TAKE)
    expect(state.seats[0]!.insurance).toBe(500)
    expect(stake).toBe(1500)
    expect(results(state)).toEqual([['loss']])
    expect(payout).toBe(1500)
  })

  it('gleicht mit eigenem Blackjack immer 1:1 aus', () => {
    const hit = round('A A K K', [1000], TAKE)
    expect(hit.payout - hit.stake).toBe(1000)
    const miss = round('A A K 9', [1000], TAKE)
    expect(miss.payout - miss.stake).toBe(1000)
  })

  it('ist verloren, wenn der Dealer keinen Blackjack hat, und die Hand läuft weiter', () => {
    const { state, stake, payout } = round('10 A 9 7', [1000], TAKE, STAND)
    expect(results(state)).toEqual([['win']])
    expect(stake).toBe(1500)
    expect(payout).toBe(2000)
  })

  it('wird je Platz einzeln angeboten, vor der Prüfung und vor jeder Aktion', () => {
    const stream = rigged('10 A 9 A 9 K 8 K')
    let s = engine.start({ seats: [1000, 600, 400] }, 0, stream)
    for (const [seat, cost] of [[0, 500], [1, 300], [2, 200]] as const) {
      const view = engine.publicView(s) as BlackjackView
      expect([s.phase, s.seat, view.cost]).toEqual(['insurance', seat, cost])
      expect(view.dealer[1]).toBeNull() // Der Blackjack des Dealers bleibt bis zuletzt verdeckt
      expect(view.can).toEqual({ hit: false, stand: false, double: false, split: false, insurance: true })
      for (const action of [HIT, STAND, DOUBLE, SPLIT]) {
        expect(engine.extraStake(s, action)).toBe(0)
        expect(() => engine.act(s, action, stream)).toThrow(RuleError)
      }
      expect(engine.extraStake(s, DECLINE)).toBe(0)
      s = engine.act(s, seat === 1 ? TAKE : DECLINE, stream)
    }
    expect(s.phase).toBe('done')
    expect(s.seats.map((seat) => seat.insurance)).toEqual([0, 300, 0])
    expect(results(s)).toEqual([['loss'], ['push'], ['loss']])
    expect(engine.payout(s)).toBe(600 + 900)
  })

  it('kostet den halben Einsatz, abgerundet', () => {
    const { state, stake } = round('10 A 9 K', [101], TAKE)
    expect(state.seats[0]!.insurance).toBe(50)
    expect(stake).toBe(151)
  })

  it('entfällt, wenn sie 0,00 KLG kosten würde', () => {
    expect(round('10 A 9 7', [1]).state).toMatchObject({ phase: 'play', seat: 0 })
    expect(round('10 A 9 K', [1]).state.phase).toBe('done')
    expect(round('10 10 A 9 9 7', [1, 100]).state).toMatchObject({ phase: 'insurance', seat: 1 })
  })

  it('gibt es nur bei offenem Ass', () => {
    expect(round('10 K 9 7', [1000]).state.phase).toBe('play')
    expect(round('10 7 9 A', [1000]).state.phase).toBe('play')
    const { state, stream } = round('10 K 9 7', [1000])
    expect(engine.extraStake(state, TAKE)).toBe(0)
    expect(() => engine.act(state, TAKE, stream)).toThrow(RuleError)
  })
})

describe('Dealer', () => {
  it('bleibt bei weicher 17 stehen', () => {
    const two = round('K A 8 6', [1000], DECLINE, STAND)
    expect(show(two.state.dealer)).toBe('A 6')
    expect(results(two.state)).toEqual([['win']])
    const three = round('K 3 8 3 A', [1000], STAND)
    expect(show(three.state.dealer)).toBe('3 3 A')
    expect(results(three.state)).toEqual([['win']])
  })

  it('zieht bei 16 und zählt das Ass notfalls als 1', () => {
    const { state } = round('K 5 8 A K 4', [1000], STAND)
    expect(show(state.dealer)).toBe('5 A K 4')
    expect(total(state.dealer)).toEqual({ value: 20, soft: false })
    expect(results(state)).toEqual([['loss']])
  })

  it('zieht nicht, wenn alle Hände überkauft sind oder Blackjack haben', () => {
    const bust = round('10 6 6 10 K', [1000], HIT)
    expect(show(bust.state.dealer)).toBe('6 10')
    expect(results(bust.state)).toEqual([['bust']])
    const mixed = round('A 10 6 K 6 10 K', [1000, 1000], HIT)
    expect(show(mixed.state.dealer)).toBe('6 10')
    expect(results(mixed.state)).toEqual([['blackjack'], ['bust']])
  })

  it('zieht, solange eine geteilte Hand noch im Spiel ist', () => {
    const { state, payout } = round('8 6 8 10 7 K K 5', [1000], SPLIT, HIT, STAND)
    expect(show(state.dealer)).toBe('6 10 5')
    expect(results(state)).toEqual([['bust', 'loss']])
    expect(payout).toBe(0)
  })
})

describe('Verdoppeln', () => {
  it('kostet den Einsatz noch einmal und gibt genau eine Karte', () => {
    const { state, stake, payout } = round('5 6 6 10 2 K', [1000], DOUBLE)
    expect(hands(state)).toEqual([['5 6 2']])
    expect(state.seats[0]!.hands[0]).toMatchObject({ stake: 2000, doubled: true, result: 'win' })
    expect(stake).toBe(2000)
    expect(payout).toBe(4000)
  })

  it('geht nur mit den ersten zwei Karten', () => {
    const { state, stream, view } = round('2 6 3 10 4', [1000], HIT)
    expect(view.can.double).toBe(false)
    expect(engine.extraStake(state, DOUBLE)).toBe(0)
    expect(() => engine.act(state, DOUBLE, stream)).toThrow(RuleError)
  })

  it('ist auch nach dem Teilen erlaubt', () => {
    const { state, stake, payout } = round('8 6 8 10 3 2 10 9 K', [1000], SPLIT, DOUBLE, DOUBLE)
    expect(hands(state)).toEqual([['8 3 10', '8 2 9']])
    expect(stake).toBe(4000)
    expect(payout).toBe(8000)
  })
})

describe('Teilen', () => {
  it('gibt zuerst der linken, dann der rechten Hand eine Karte und spielt links zuerst', () => {
    const stream = rigged('8 6 8 10 2 3 K K 5')
    let s = engine.start({ seats: [1000] }, 0, stream)
    expect(engine.extraStake(s, SPLIT)).toBe(1000)
    s = engine.act(s, SPLIT, stream)
    expect(hands(s)).toEqual([['8 2', '8 3']])
    expect(s.hand).toBe(0)
    s = engine.act(s, HIT, stream) // 20, bleibt am Zug
    expect(s.hand).toBe(0)
    s = engine.act(s, STAND, stream)
    expect(s.hand).toBe(1)
    s = engine.act(s, HIT, stream) // 21, damit fertig
    expect(s.phase).toBe('done')
    expect(results(s)).toEqual([['loss', 'push']])
  })

  it('geht bei gleichem Zählwert, also auch mit König und Dame', () => {
    expect(round('K 6 D 10', [1000]).view.can.split).toBe(true)
    expect(round('10 6 B 10', [1000]).view.can.split).toBe(true)
    const { view, state, stream } = round('K 6 9 10', [1000])
    expect(view.can.split).toBe(false)
    expect(engine.extraStake(state, SPLIT)).toBe(0)
    expect(() => engine.act(state, SPLIT, stream)).toThrow(RuleError)
  })

  it('geht nur einmal je Platz', () => {
    const { view, state, stream } = round('8 6 8 10 8 8', [1000], SPLIT)
    expect(hands(state)).toEqual([['8 8', '8 8']])
    expect(view.can).toMatchObject({ split: false, double: true })
    expect(engine.extraStake(state, SPLIT)).toBe(0)
    expect(() => engine.act(state, SPLIT, stream)).toThrow(RuleError)
    // Ein anderer Platz darf danach trotzdem noch teilen
    const next = round('8 9 6 8 9 10 K 9', [1000, 1000], SPLIT, STAND, STAND)
    expect(next.state.seat).toBe(1)
    expect(next.view.can.split).toBe(true)
  })

  it('gibt geteilten Assen je eine Karte, und 21 ist dann kein Blackjack', () => {
    const { state, stake, payout } = round('A 6 A 10 K 5 K', [1000], SPLIT)
    expect(hands(state)).toEqual([['A K', 'A 5']])
    expect(results(state)).toEqual([['win', 'win']])
    expect(stake).toBe(2000)
    expect(payout).toBe(4000) // 1:1, nicht 3:2
    const push = round('A 6 A 5 K 9 10', [1000], SPLIT)
    expect(results(push.state)).toEqual([['push', 'loss']])
    expect(push.payout).toBe(1000)
  })

  it('macht auch aus Zehnerkarte und Ass nur eine normale 21', () => {
    const { state, payout } = round('K 6 D 10 A 9 K', [1000], SPLIT, STAND)
    expect(results(state)).toEqual([['win', 'win']])
    expect(payout).toBe(4000)
  })
})

describe('Basisstrategie', () => {
  const card = (label: string): Card => ({ rank: rank(label), suit: 0 })
  const move = (cards: string, up: string, can = { double: true, split: false }) => bestMove(cards.split(' ').map(card), card(up), can)
  const pair = { double: true, split: true }

  it('hat für jede Zeile zehn Spalten', () => {
    for (const row of [...HARD, ...SOFT, ...PAIRS]) expect(row.moves).toMatch(/^[KHVWT]{10}$/)
  })

  it('spielt die bekannten Grenzfälle', () => {
    expect(move('10 6', 'K')).toBe('hit')
    expect(move('10 6', '6')).toBe('stand')
    expect(move('10 2', '3')).toBe('hit')
    expect(move('6 5', '10')).toBe('double')
    expect(move('6 5', 'A')).toBe('hit')
    expect(move('A 7', '6')).toBe('double')
    expect(move('A 3 4', '6', { double: false, split: false })).toBe('stand')
    expect(move('A 2 4', '6', { double: false, split: false })).toBe('hit')
    expect(move('A 7', '9')).toBe('hit')
    expect(move('8 8', 'A', pair)).toBe('split')
    expect(move('8 8', '10')).toBe('hit')
    expect(move('9 9', '7', pair)).toBe('stand')
    expect(move('5 5', '9', pair)).toBe('double')
    expect(move('K D', '6', pair)).toBe('stand')
  })
})
