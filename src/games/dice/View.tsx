import { BRAND } from '../../config/brand.ts'
import { useState } from 'react'
import { E4, clamp, formatAmount, formatMult, payoutFor, toInput } from '../../core/money/money.ts'
import { DecimalField, Segmented } from '../../ui/controls.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { useGame, type PlayResult } from '../shared/useGame.ts'
import { chanceForMult, DICE_MAX, DICE_MIN, diceEngine, diceMult, type DiceOptions, type DiceState } from './engine.ts'
import './dice.css'

const DEFAULTS: DiceOptions = { chance: 5000, direction: 'under' }

export default function View() {
  const [shown, setShown] = useState<number | null>(null)
  /** Ergebnis, das nach einer Änderung nicht mehr zu den Einstellungen passt */
  const [stale, setStale] = useState<PlayResult | null>(null)
  const game = useGame<DiceOptions, DiceState, never, DiceState>(diceEngine, {
    defaults: DEFAULTS,
    async present(view, clock) {
      const from = Math.floor(Math.random() * 10_000)
      await clock.tween(480, 90, (t) => setShown(Math.round(from + (view.roll - from) * (1 - (1 - t) ** 3))))
    },
  })
  const { options: o } = game
  const last = game.last === stale ? null : game.last
  const change = (next: Partial<DiceOptions>): void => {
    if ((next.chance ?? o.chance) === o.chance && (next.direction ?? o.direction) === o.direction) return
    game.setOptions(next)
    setStale(game.last)
    setShown(null)
  }
  const mult = diceMult(o.chance)
  const locked = game.status !== 'idle' || game.auto.running
  const under = o.direction === 'under'
  const edge = under ? o.chance : 10_000 - o.chance
  const setChance = (chance: number): void => change({ chance: clamp(Math.round(chance), DICE_MIN, DICE_MAX) })
  const outcome = last ? (last.payout > 0 ? 'gewinn' : 'verlust') : ''

  return (
    <GameFrame
      id="dice"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Setzen', sub: `Zahlt ${formatAmount(payoutFor(game.stake, mult))} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      stage={
        <div className="dice">
          <output className={`dice-zahl num ${outcome}`}>{shown === null ? '––,––' : toInput(shown)}</output>
          <p className="dice-text">{last ? (last.payout > 0 ? `Gewonnen, +${formatAmount(last.payout)} ${BRAND.coinCode}` : 'Verloren') : `${under ? 'Unter' : 'Ab'} ${toInput(edge)} gewinnst du`}</p>
          <div className="dice-klinge" data-richtung={o.direction} style={{ '--kante': `${edge / 100}%` } as React.CSSProperties}>
            <div className="dice-schiene" />
            <input
              type="range"
              min={0}
              max={10_000}
              step={1}
              value={edge}
              disabled={locked}
              aria-label="Gewinngrenze"
              aria-valuetext={`Gewinnchance ${toInput(o.chance)} Prozent`}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setChance(under ? Number(e.target.value) : 10_000 - Number(e.target.value))}
            />
            {shown !== null && <div className={`dice-treffer ${outcome}`} style={{ transform: `translateX(${shown / 100}%)` }}><i /></div>}
            <div className="dice-skala num" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
          </div>
        </div>
      }
      controls={
        <>
          <Segmented hideLabel label="Richtung" disabled={locked} value={o.direction} onChange={(direction) => change({ direction })} options={[{ value: 'under', label: 'Darunter' }, { value: 'over', label: 'Darüber' }]} />
          <div className="zeile">
            <DecimalField label="Gewinnchance" unit="%" value={o.chance} min={DICE_MIN} max={DICE_MAX} disabled={locked} onChange={setChance} />
            <DecimalField label="Multiplikator" unit="×" digits={4} value={mult} min={diceMult(DICE_MAX)} max={9900 * E4} disabled={locked} onChange={(m) => setChance(chanceForMult(m))} />
          </div>
        </>
      }
      renderRecent={(r) => (r.payout > 0 ? formatMult(r.mult) : '0×')}
    />
  )
}
