import { drawCard, newShoe, type Card, type Shoe } from '../../core/engine/cards.ts'
import { RuleError, type GameEngine } from '../../core/engine/types.ts'
import type { RandomSource } from '../../core/fairness/stream.ts'

export interface BlackjackOptions {
  /** Einsatz je Platz, 1 bis 5 Plätze */
  seats: number[]
}
export type BlackjackAction =
  | { type: 'insurance'; take: boolean }
  | { type: 'hit' }
  | { type: 'stand' }
  | { type: 'double' }
  | { type: 'split' }

export type HandResult = 'blackjack' | 'win' | 'push' | 'loss' | 'bust'
export interface Hand {
  cards: Card[]
  stake: number
  doubled: boolean
  done: boolean
  result: HandResult | null
}
export interface Seat {
  stake: number
  hands: Hand[]
  split: boolean
  /** null = noch nicht entschieden oder nicht angeboten */
  insurance: number | null
}
export interface BlackjackState {
  seats: Seat[]
  dealer: Card[]
  phase: 'insurance' | 'play' | 'done'
  /** Platz und Hand, die am Zug sind */
  seat: number
  hand: number
  shoe: Shoe
}
export interface BlackjackView {
  seats: Seat[]
  /** Verdeckte Karte ist null */
  dealer: (Card | null)[]
  dealerTotal: number
  phase: BlackjackState['phase']
  seat: number
  hand: number
  can: { hit: boolean; stand: boolean; double: boolean; split: boolean; insurance: boolean }
  /** Kosten für Verdoppeln und Teilen beziehungsweise Versicherung */
  cost: number
}

const points = (c: Card): number => Math.min(c.rank, 10)

export function total(cards: readonly Card[]): { value: number; soft: boolean } {
  const hard = cards.reduce((a, c) => a + points(c), 0)
  const soft = cards.some((c) => c.rank === 1) && hard + 10 <= 21
  return { value: soft ? hard + 10 : hard, soft }
}

export const isBlackjack = (cards: readonly Card[]): boolean => cards.length === 2 && total(cards).value === 21
const natural = (seat: Seat): boolean => !seat.split && isBlackjack(seat.hands[0]!.cards)
const insuranceCost = (seat: Seat): number => Math.floor(seat.stake / 2)

const newHand = (cards: Card[], stake: number): Hand => ({ cards, stake, doubled: false, done: false, result: null })

function clone(s: BlackjackState): BlackjackState {
  return {
    ...s,
    seats: s.seats.map((seat) => ({ ...seat, hands: seat.hands.map((h) => ({ ...h, cards: [...h.cards] })) })),
    dealer: [...s.dealer],
    shoe: { order: [...s.shoe.order], pos: s.shoe.pos },
  }
}

/** Vergleicht jede Hand mit dem Dealer */
function settle(s: BlackjackState): void {
  const dealer = total(s.dealer).value
  const dealerBj = isBlackjack(s.dealer)
  for (const seat of s.seats)
    for (const hand of seat.hands) {
      hand.done = true
      const value = total(hand.cards).value
      if (value > 21) hand.result = 'bust'
      else if (natural(seat)) hand.result = dealerBj ? 'push' : 'blackjack'
      else if (dealerBj) hand.result = 'loss'
      else if (dealer > 21 || value > dealer) hand.result = 'win'
      else hand.result = value === dealer ? 'push' : 'loss'
    }
  s.phase = 'done'
}

/** Sucht die nächste offene Hand. Gibt es keine, spielt der Dealer. */
function advance(s: BlackjackState, stream: RandomSource): void {
  for (let i = 0; i < s.seats.length; i++)
    for (let h = 0; h < s.seats[i]!.hands.length; h++) {
      const hand = s.seats[i]!.hands[h]!
      if (!hand.done && total(hand.cards).value >= 21) hand.done = true
      if (!hand.done) {
        s.seat = i
        s.hand = h
        s.phase = 'play'
        return
      }
    }
  const live = s.seats.some((seat) => !natural(seat) && seat.hands.some((h) => total(h.cards).value <= 21))
  if (live) while (total(s.dealer).value < 17) s.dealer.push(drawCard(s.shoe, stream))
  settle(s)
}

/** Springt zum nächsten Platz, dem eine Versicherung angeboten wird; sonst wird geprüft und gespielt. */
function nextInsurance(s: BlackjackState, from: number, stream: RandomSource): void {
  for (let i = from; i < s.seats.length; i++)
    if (insuranceCost(s.seats[i]!) > 0) {
      s.phase = 'insurance'
      s.seat = i
      s.hand = 0
      return
    }
  if (isBlackjack(s.dealer)) settle(s)
  else advance(s, stream)
}

const activeHand = (s: BlackjackState): Hand => s.seats[s.seat]!.hands[s.hand]!
const canSplit = (s: BlackjackState): boolean => {
  const seat = s.seats[s.seat]!
  const [a, b] = activeHand(s).cards
  return s.phase === 'play' && !seat.split && activeHand(s).cards.length === 2 && points(a!) === points(b!)
}
const canDouble = (s: BlackjackState): boolean => s.phase === 'play' && activeHand(s).cards.length === 2

export const blackjackEngine: GameEngine<BlackjackOptions, BlackjackState, BlackjackAction> = {
  id: 'blackjack',
  rulesVersion: 1,
  validate: (o) =>
    o.seats.length >= 1 && o.seats.length <= 5 && o.seats.every((s) => Number.isInteger(s) && s > 0) ? null : 'Belege 1 bis 5 Plätze.',
  stakeOf: (o) => o.seats.reduce((a, b) => a + b, 0),
  start(o, _stake, stream) {
    const s: BlackjackState = {
      seats: o.seats.map((stake) => ({ stake, hands: [newHand([], stake)], split: false, insurance: null })),
      dealer: [],
      phase: 'play',
      seat: 0,
      hand: 0,
      shoe: newShoe(),
    }
    for (let round = 0; round < 2; round++) {
      for (const seat of s.seats) seat.hands[0]!.cards.push(drawCard(s.shoe, stream))
      s.dealer.push(drawCard(s.shoe, stream))
    }
    if (s.dealer[0]!.rank === 1) nextInsurance(s, 0, stream)
    else if (isBlackjack(s.dealer)) settle(s)
    else advance(s, stream)
    return s
  },
  act(state, a, stream) {
    if (state.phase === 'done') throw new RuleError('Diese Runde ist bereits beendet.')
    const s = clone(state)
    if (a.type === 'insurance') {
      if (s.phase !== 'insurance') throw new RuleError('Gerade wird keine Versicherung angeboten.')
      const seat = s.seats[s.seat]!
      seat.insurance = a.take ? insuranceCost(seat) : 0
      nextInsurance(s, s.seat + 1, stream)
      return s
    }
    if (s.phase !== 'play') throw new RuleError('Entscheide zuerst über die Versicherung.')
    const seat = s.seats[s.seat]!
    const hand = activeHand(s)
    if (a.type === 'stand') hand.done = true
    else if (a.type === 'hit') hand.cards.push(drawCard(s.shoe, stream))
    else if (a.type === 'double') {
      if (!canDouble(s)) throw new RuleError('Verdoppeln geht nur mit zwei Karten.')
      hand.stake *= 2
      hand.doubled = true
      hand.cards.push(drawCard(s.shoe, stream))
      hand.done = true
    } else {
      if (!canSplit(s)) throw new RuleError('Teilen geht nur einmal und nur bei gleichem Zählwert.')
      const [first, second] = hand.cards
      seat.split = true
      const left = newHand([first!, drawCard(s.shoe, stream)], seat.stake)
      const right = newHand([second!, drawCard(s.shoe, stream)], seat.stake)
      if (first!.rank === 1) left.done = right.done = true
      seat.hands = [left, right]
    }
    advance(s, stream)
    return s
  },
  extraStake(s, a) {
    if (a.type === 'insurance') return a.take && s.phase === 'insurance' ? insuranceCost(s.seats[s.seat]!) : 0
    return (a.type === 'double' && canDouble(s)) || (a.type === 'split' && canSplit(s)) ? activeHand(s).stake : 0
  },
  isFinished: (s) => s.phase === 'done',
  payout(s) {
    if (s.phase !== 'done') return 0
    let sum = 0
    for (const seat of s.seats) {
      if (seat.insurance && isBlackjack(s.dealer)) sum += seat.insurance * 3
      for (const h of seat.hands) {
        if (h.result === 'blackjack') sum += Math.floor((h.stake * 5) / 2)
        else if (h.result === 'win') sum += h.stake * 2
        else if (h.result === 'push') sum += h.stake
      }
    }
    return sum
  },
  publicView(s): BlackjackView {
    const hidden = s.phase !== 'done'
    const play = s.phase === 'play'
    return {
      seats: s.seats,
      dealer: hidden ? [s.dealer[0]!, null] : s.dealer,
      dealerTotal: hidden ? total([s.dealer[0]!]).value : total(s.dealer).value,
      phase: s.phase,
      seat: s.seat,
      hand: s.hand,
      can: { hit: play, stand: play, double: canDouble(s), split: canSplit(s), insurance: s.phase === 'insurance' },
      cost: s.phase === 'insurance' ? insuranceCost(s.seats[s.seat]!) : play ? activeHand(s).stake : 0,
    }
  },
}
