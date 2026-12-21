import type { RandomSource } from '../fairness/stream.ts'

export interface Card {
  /** 1 = Ass, 11 = Bube, 12 = Dame, 13 = König */
  rank: number
  /** 0 Kreuz, 1 Pik, 2 Herz, 3 Karo */
  suit: number
}

export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K']
export const RANK_NAME = ['', 'Ass', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Bube', 'Dame', 'König']
export const SUIT_LABEL = ['♣', '♠', '♥', '♦']
export const SUIT_NAME = ['Kreuz', 'Pik', 'Herz', 'Karo']

export function cardName(card: Card): string {
  return `${SUIT_NAME[card.suit]} ${RANK_NAME[card.rank]}`
}

/** 8 Decks, schrittweise gemischt nach dem Verfahren von FairStream.sample */
export interface Shoe {
  order: number[]
  pos: number
}

export const newShoe = (): Shoe => ({ order: Array.from({ length: 416 }, (_, i) => i), pos: 0 })

/** Zieht eine Karte und verändert den übergebenen Schuh */
export function drawCard(shoe: Shoe, stream: RandomSource): Card {
  const j = shoe.pos + stream.nextInt(shoe.order.length - shoe.pos)
  const i = shoe.order[j]!
  shoe.order[j] = shoe.order[shoe.pos]!
  shoe.order[shoe.pos] = i
  shoe.pos++
  return { rank: (i % 13) + 1, suit: Math.floor(i / 13) % 4 }
}
