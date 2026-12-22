import { BRAND } from '../../config/brand.ts'
import { useEffect, useRef, useState } from 'react'
import { E4, formatAmount, formatMult } from '../../core/money/money.ts'
import { Segmented } from '../../ui/controls.tsx'
import { GameFrame } from '../shared/GameFrame.tsx'
import { useGame } from '../shared/useGame.ts'
import { Board, type Mode } from './Board.tsx'
import { ChipActions, ChipBar, CHIPS, resultText, useChips, WIN_STYLE } from './chips.tsx'
import { colorOf, ROULETTE_BETS, rouletteEngine, type RouletteOptions, type RouletteState } from './engine.ts'
import { Wheel, type WheelHandle } from './Wheel.tsx'
import './roulette.css'

const COLOR = { null: 'Grün', rot: 'Rot', schwarz: 'Schwarz' }
const pays = (key: string): string => formatMult(ROULETTE_BETS.get(key)!.pays * E4)
const MODES: { value: Mode; label: string; help: string }[] = [
  { value: 'zahl', label: 'Zahl', help: `Tippe auf eine Zahl. Sie zahlt ${pays('n1')}.` },
  { value: 'split', label: 'Split', help: `Zwei Zahlen: Tippe auf ihre Kante. ${pays('split:1-2')}` },
  { value: 'reihe', label: 'Reihe', help: `Drei Zahlen: Tippe auf ihre Reihe. ${pays('reihe:1')}` },
  { value: 'ecke', label: 'Ecke', help: `Vier Zahlen: Tippe auf ihre Ecke. ${pays('ecke:1')}` },
  { value: 'doppel', label: 'Doppel', help: `Sechs Zahlen: Tippe zwischen Reihen. ${pays('doppel:1')}` },
]

/** So lange bleibt das Rad am Handy nach der Runde über dem Tableau stehen */
const HOLD_MS = 1500

export default function View() {
  const wheel = useRef<WheelHandle>(null)
  const cover = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('zahl')
  const [open, setOpen] = useState(false)
  const [past, setPast] = useState<number[]>([])
  const [hover, setHover] = useState<string | null>(null)
  const [touched, setTouched] = useState<string | null>(null)
  const game = useGame<RouletteOptions, RouletteState, never, RouletteState>(rouletteEngine, {
    defaults: { bets: {} },
    async present(view, clock) {
      table.remember()
      setTouched(null)
      setHover(null)
      setOpen(true)
      // Je nach Rollstand läge das Rad sonst außer Sicht oder unter den Chips
      const disc = cover.current?.firstElementChild?.getBoundingClientRect()
      if (disc && (disc.top < 40 || disc.bottom > innerHeight - 110)) cover.current!.scrollIntoView({ block: 'start' })
      await wheel.current?.spin(view.number, clock)
      await clock.wait(40, 0)
      setPast((p) => [view.number, ...p].slice(0, 10))
    },
  })
  const { options: o, last, view, auto } = game
  const locked = game.status !== 'idle' || auto.running
  const table = useChips(o.bets, (bets) => game.setOptions({ bets }), locked)

  useEffect(() => {
    if (!last) return
    const timer = setTimeout(() => setOpen(false), HOLD_MS)
    return () => clearTimeout(timer)
  }, [last])

  const number = last ? view!.number : null
  const color = number === null ? null : colorOf(number)
  const result = last && resultText(last)
  const shown = hover ?? touched
  const count = Object.keys(o.bets).length

  return (
    <GameFrame
      id="roulette"
      locked={locked}
      totalStake={table.total}
      onScale={table.scale}
      main={{ label: game.status === 'busy' ? 'Läuft …' : 'Setzen', sub: table.blocked ?? `Einsatz ${formatAmount(table.total)} ${BRAND.coinCode}`, kind: 'bet', disabled: game.status !== 'idle' || table.blocked !== null, onPress: () => void game.bet() }}
      secondary={<ChipBar table={table} />}
      auto={auto}
      autoBlocked={table.blocked}
      recent={game.recent}
      renderRecent={(r) => {
        const n = past[game.recent.indexOf(r)]
        return n !== undefined && <span className={`rl-marke ${colorOf(n)}`}>{n}<small aria-label={COLOR[colorOf(n)]}>{COLOR[colorOf(n)][0]}</small></span>
      }}
      onSkip={game.skip}
      onNumber={(n) => CHIPS[n - 1] && !locked && table.setChip(CHIPS[n - 1]!)}
      stage={
        <div className="rl">
          <div className="rl-tisch" style={last?.outcome === 'win' ? WIN_STYLE : undefined}>
            <div className="rl-seite" onClick={(e) => !locked && e.stopPropagation()}>
              <p className="rl-stand num"><small>Gesamteinsatz</small><b>{formatAmount(table.total)}</b><span className="leise">{count === 1 ? '1 Wette' : `${count} Wetten`} auf dem Tisch</span></p>
              <Segmented hideLabel label="Wettart" value={mode} onChange={(m) => { setMode(m); setTouched(null) }} options={MODES} />
              <p className="rl-hilfe num">
                {shown
                  ? o.bets[shown] ? `${ROULETTE_BETS.get(shown)!.label} (${pays(shown)}): ${formatAmount(o.bets[shown])} ${BRAND.coinCode}` : `${ROULETTE_BETS.get(shown)!.label}, zahlt ${pays(shown)}`
                  : result && table.settled
                    ? <>{number} {COLOR[color!]}: <b className={result.tone}>{result.text}</b></>
                    : MODES.find((m) => m.value === mode)!.help}
              </p>
            </div>
            <Board
              bets={o.bets}
              mode={mode}
              locked={locked}
              hit={number}
              wins={last && table.settled ? view!.wins : null}
              hover={hover}
              onHover={setHover}
              onPlace={(key) => { setTouched(key); table.place(key) }}
              corners={[<ChipActions key="legen" table={table} part="legen" />, <ChipActions key="menge" table={table} part="menge" />]}
            />
            <div className={`rl-rad ${open ? 'offen' : ''}`} ref={cover} onClick={() => game.status === 'idle' && setOpen(false)}>
              <Wheel ref={wheel}>
                {result && (
                  <div className="rl-ergebnis num" key={last.id}>
                    <b>{number}</b>
                    <span>{COLOR[color!]}</span>
                    <small className={`${result.tone} ${last.payout >= 100_000_000 ? 'lang' : ''}`}>{last.payout > 0 ? `${last.outcome === 'win' ? '+' : ''}${formatAmount(last.payout)} ${BRAND.coinCode}` : 'Verloren'}</small>
                  </div>
                )}
              </Wheel>
            </div>
          </div>
          <p className="sr" role="status">{number !== null && `Gefallen: ${number}, ${COLOR[color!]}`}</p>
        </div>
      }
    />
  )
}
