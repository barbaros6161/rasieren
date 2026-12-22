import { BRAND } from '../../config/brand.ts'
import { useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import type { Card } from '../../core/engine/cards.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { ChipActions, ChipBar, CHIPS, PlacedChip, resultText, useChips, WIN_STYLE } from '../roulette/chips.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { PlayingCard } from '../shared/PlayingCard.tsx'
import { useGame } from '../shared/useGame.ts'
import { BACCARAT_BETS, BACCARAT_LABEL, BACCARAT_PAYS, baccaratEngine, handTotal, type BaccaratBet, type BaccaratOptions, type BaccaratState } from './engine.ts'
import './baccarat.css'

/** Reihenfolge beim Geben: Spieler, Bank, Spieler, Bank, dann die dritten Karten */
const visible = (view: BaccaratState, dealt: number): { player: Card[]; banker: Card[] } => {
  const extra = dealt - 4
  const third = view.player.length === 3 ? 1 : 0
  return {
    player: view.player.slice(0, Math.min(2, Math.ceil(dealt / 2)) + (extra > 0 ? third : 0)),
    banker: view.banker.slice(0, Math.min(2, Math.floor(dealt / 2)) + (extra > third ? 1 : 0)),
  }
}

function Hand({ side, cards, round, state }: { side: 'spieler' | 'bank'; cards: Card[]; round: number; state: 'sieger' | 'gleich' | 'verlierer' | null }) {
  return (
    <div className={`bc-hand ${side} ${state ?? ''}`} role="group" aria-label={BACCARAT_LABEL[side]}>
      <p className="bc-kopf">
        <span>{BACCARAT_LABEL[side]}</span>
        <b className="num" aria-label={cards.length ? `${handTotal(cards)} Punkte` : undefined}>{cards.length ? handTotal(cards) : '–'}</b>
      </p>
      <div className="bc-karten" data-karten={cards.length}>
        {cards.length === 0 ? [0, 1].map((i) => <i key={i} />) : cards.map((card, i) => <PlayingCard key={`${round}-${i}`} card={card} fresh />)}
      </div>
      <p className="bc-fahne">{state === 'sieger' ? 'Gewinnt' : state === 'gleich' ? 'Gleichstand' : ''}</p>
    </div>
  )
}

export default function View() {
  /** Schon sichtbare Karten der laufenden Runde */
  const [dealt, setDealt] = useState(0)
  const [round, setRound] = useState(0)
  const [past, setPast] = useState<BaccaratBet[]>([])
  const game = useGame<BaccaratOptions, BaccaratState, never, BaccaratState>(baccaratEngine, {
    defaults: { bets: {} },
    async present(view, clock) {
      table.remember()
      setRound((r) => r + 1)
      const count = view.player.length + view.banker.length
      for (let i = 1; i <= count; i++) {
        setDealt(i)
        if (!clock.skipped) play('reveal')
        // Vor den dritten Karten kurz innehalten
        await clock.wait(i < 4 ? 165 : 215, 20)
      }
      setPast((p) => [view.winner, ...p].slice(0, 10))
    },
  })
  const { options: o, last, view, auto } = game
  const locked = game.status !== 'idle' || auto.running
  const table = useChips(o.bets as Record<string, number>, (bets) => game.setOptions({ bets }), locked)
  const hands = view ? visible(view, dealt) : { player: [], banker: [] }
  const winner = last && view ? view.winner : null
  const result = last && resultText(last)
  const settled = winner !== null && table.settled
  const handState = (side: 'spieler' | 'bank') => (winner === null ? null : winner === 'gleich' ? 'gleich' : winner === side ? 'sieger' : 'verlierer')

  return (
    <GameFrame
      id="baccarat"
      locked={locked}
      totalStake={table.total}
      onScale={table.scale}
      main={{ label: game.status === 'busy' ? 'Läuft …' : 'Setzen', sub: table.blocked ?? `Einsatz ${formatAmount(table.total)} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle' || table.blocked !== null, onPress: () => void game.bet() }}
      secondary={<ChipBar table={table} />}
      auto={auto}
      autoBlocked={table.blocked}
      recent={game.recent}
      renderRecent={(r) => {
        const side = past[game.recent.indexOf(r)]
        return side && <span className={`bc-marke ${side}`} role="img" aria-label={BACCARAT_LABEL[side]}>{BACCARAT_LABEL[side][0]}</span>
      }}
      onSkip={game.skip}
      onNumber={(n) => {
        if (locked) return
        if (n <= CHIPS.length) table.setChip(CHIPS[n - 1]!)
        else table.place(BACCARAT_BETS[n - 1 - CHIPS.length]!)
      }}
      stage={
        <div className="bc">
          <div className="bc-tisch" style={last?.outcome === 'win' ? WIN_STYLE : undefined}>
            <Hand side="spieler" cards={hands.player} round={round} state={handState('spieler')} />
            <Hand side="bank" cards={hands.banker} round={round} state={handState('bank')} />
            <p className="bc-meldung num" role="status">
              {result && winner
                ? <><span className="bc-wer">{winner === 'gleich' ? 'Unentschieden' : `${BACCARAT_LABEL[winner]} gewinnt`} {Math.max(view!.playerTotal, view!.bankerTotal)}:{Math.min(view!.playerTotal, view!.bankerTotal)}</span> <b className={result.tone}>{result.text}</b></>
                : game.status === 'busy' ? 'Karten werden gegeben' : 'Wähle einen Chip und tippe auf ein Feld'}
            </p>
            <div className="bc-wetten">
              {BACCARAT_BETS.map((bet, i) => {
                const stake = o.bets[bet]
                const push = winner === 'gleich' && bet !== 'gleich'
                return (
                  <button
                    key={bet}
                    type="button"
                    className={`bc-wette ${bet} ${winner === bet ? 'treffer' : ''}`}
                    aria-disabled={locked}
                    aria-label={`${BACCARAT_LABEL[bet]}, zahlt ${formatMult(BACCARAT_PAYS[bet])}${stake ? `, ${formatAmount(stake)} ${BRAND.coinCode} gesetzt` : ''}`}
                    title={`Taste ${CHIPS.length + 1 + i}`}
                    onClick={(e) => {
                      if (locked) return
                      e.stopPropagation()
                      table.place(bet)
                    }}
                  >
                    <b>{BACCARAT_LABEL[bet]}</b>
                    <span className="num">{formatMult(BACCARAT_PAYS[bet])}</span>
                    <i>{stake ? <PlacedChip amount={stake} state={settled ? (winner === bet ? 'win' : push ? undefined : 'loss') : undefined} /> : null}</i>
                  </button>
                )
              })}
            </div>
            <div className="bc-aktionen">
              <ChipActions table={table} part="legen" />
              <ChipActions table={table} part="menge" />
            </div>
          </div>
        </div>
      }
    />
  )
}
