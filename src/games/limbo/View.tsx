import { BRAND } from '../../config/brand.ts'
import { useState } from 'react'
import { formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { DecimalField } from '../../ui/controls.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { useGame, type PlayResult } from '../shared/useGame.ts'
import { LIMBO_MAX, LIMBO_MIN, limboEngine, type LimboOptions, type LimboState } from './engine.ts'
import './limbo.css'

const DEFAULTS: LimboOptions = { target: 200 }
const QUICK = [150, 200, 500, 1000, 10_000]
const chanceFormat = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumSignificantDigits: 4 })

export default function View() {
  const [shown, setShown] = useState<number | null>(null)
  /** Ergebnis, das nach einer Änderung nicht mehr zum Ziel passt */
  const [stale, setStale] = useState<PlayResult | null>(null)
  const game = useGame<LimboOptions, LimboState, never, LimboState>(limboEngine, {
    defaults: DEFAULTS,
    present: (view, clock) =>
      // Gleichmäßig in der Größenordnung, damit auch große Zahlen sichtbar klettern
      clock.tween(Math.min(1100, 380 + 150 * Math.log10(view.result / 100) * 2), 90, (t) => setShown(t === 1 ? view.result : Math.floor(100 * (view.result / 100) ** (1 - (1 - t) ** 2)))),
  })
  const { options: o } = game
  const last = game.last === stale ? null : game.last
  const setTarget = (target: number): void => {
    if (target === o.target) return
    game.setOptions({ target })
    setStale(game.last)
    setShown(null)
  }
  const locked = game.status !== 'idle' || game.auto.running
  const outcome = last ? (last.payout > 0 ? 'gewinn' : 'verlust') : ''
  return (
    <GameFrame
      id="limbo"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Setzen', sub: `Zahlt ${formatAmount(payoutFor(game.stake, o.target * 100))} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      renderRecent={(r) => (r.payout > 0 ? formatMult(r.mult) : '0×')}
      stage={
        <div className="limbo">
          <p className="limbo-ziel num"><span className="leise">Ziel</span> <b>{formatMult(o.target * 100)}</b></p>
          <output className={`limbo-zahl num ${outcome}`} style={{ '--stellen': formatMult((shown ?? 100) * 100).length } as React.CSSProperties}>{formatMult((shown ?? 100) * 100)}</output>
          <p className={`limbo-text ${outcome}`}>{last ? (last.payout > 0 ? `Gewonnen, +${formatAmount(last.payout)} ${BRAND.coinCode}` : 'Unter dem Ziel') : ' '}</p>
        </div>
      }
      controls={
        <>
          <DecimalField label="Zielmultiplikator" unit="×" hint={`Chance ${chanceFormat.format(9900 / o.target)} %`} value={o.target} min={LIMBO_MIN} max={LIMBO_MAX} disabled={locked} onChange={setTarget} />
          <div className="limbo-schnell">
            {QUICK.map((q) => <button key={q} type="button" className="knopf geist num" disabled={locked} aria-pressed={q === o.target} onClick={() => setTarget(q)}>{(q / 100).toLocaleString('de-DE')}×</button>)}
          </div>
        </>
      }
    />
  )
}
