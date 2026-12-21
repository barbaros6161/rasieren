import { cardName, RANK_LABEL, type Card } from '../../core/engine/cards.ts'

const SUIT_PATH = [
  'M12 3a4.500 4.500 0 0 0-4.200 6.100A4.600 4.600 0 1 0 11 16.500L9.500 21h5L13 16.500a4.600 4.600 0 1 0 3.200-7.400A4.500 4.500 0 0 0 12 3z',
  'M12 2.500C10 7 4 9.500 4 14a4 4 0 0 0 7 2.500L9.500 21h5L13 16.500a4 4 0 0 0 7-2.500c0-4.500-6-7-8-11.500z',
  'M12 21C6 16 3 12.500 3 8.600A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2.100C21 12.500 18 16 12 21z',
  'M12 2.500 19 12l-7 9.500L5 12z',
]

/** Eigene Spielkarte; ohne card liegt sie verdeckt. Größe über die CSS-Variable --kw. */
export function PlayingCard({ card, fresh = false, delay = 0 }: { card: Card | null; fresh?: boolean; delay?: number }) {
  const style = delay ? { animationDelay: `${delay}ms` } : undefined
  if (!card) return <span className={`spielkarte ruecken ${fresh ? 'neu' : ''}`} style={style} role="img" aria-label="Verdeckte Karte" />
  const suit = <path d={SUIT_PATH[card.suit]} fill="currentColor" />
  return (
    <span className={`spielkarte ${card.suit >= 2 ? 'rot' : ''} ${fresh ? 'neu' : ''}`} style={style} role="img" aria-label={cardName(card)}>
      <b>{RANK_LABEL[card.rank]}</b>
      <svg className="klein-farbe" viewBox="0 0 24 24" aria-hidden="true">{suit}</svg>
      <svg className="gross-farbe" viewBox="0 0 24 24" aria-hidden="true">{suit}</svg>
    </span>
  )
}
