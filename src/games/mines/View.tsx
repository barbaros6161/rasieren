import { useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { Slider } from '../../ui/controls.tsx'
import { BRAND } from '../../config/brand.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain, Summary } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { FIELDS, minesEngine, minesMult, type MinesAction, type MinesOptions, type MinesState, type MinesView } from './engine.ts'
import './mines.css'

const Crystal = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="m20 4 13 12-13 20L7 16z" fill="#7fd4f5" />
    <path d="M20 4 33 16H7z" fill="#d9f5ff" />
    <path d="m14 16 6 20 6-20-6-12z" fill="#fff" opacity="0.45" />
  </svg>
)
const RustyBlade = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M4 12h32v5c-3 0-3 6 0 6v5H4v-5c3 0 3-6 0-6z" fill="#a9572f" />
    <path d="M4 12h32v2.500H4zM4 25.500h32V28H4z" fill="#d98a5b" />
    <path d="M12 20h16" stroke="#3a1a10" strokeWidth="4" strokeLinecap="round" />
    <path d="M9 16.500h3M27 23h4M20 15.500h2" stroke="#6d3218" strokeWidth="2.500" strokeLinecap="round" />
  </svg>
)

export default function View() {
  const [preset, setPreset] = useState<number[]>([])
  const game = useGame<MinesOptions, MinesState, MinesAction, MinesView>(minesEngine, {
    defaults: { mines: 3 },
    async present(view, clock, { action }) {
      if (action?.type === 'open') {
        if (view.status === 'lost') play('crash')
        else play('reveal')
      } else if (action) play('cash')
      // In einer Serie teilen sich alle Kacheln die Zeit einer Runde
      if (game.auto.running) await clock.wait(Math.min(170, 900 / Math.max(1, preset.length)), 0)
      if (view.status === 'lost') await clock.wait(420, 60)
    },
    autoAction: (view) => {
      const next = preset.find((i) => !view.opened.includes(i))
      return next === undefined ? { type: 'cashout' } : { type: 'open', index: next }
    },
  })
  const { view, options: o, auto } = game
  const running = view?.status === 'open'
  const picking = auto.mode === 'auto' && !running && !auto.running
  const locked = game.status !== 'idle' || auto.running
  const maxPreset = FIELDS - o.mines
  const chosen = preset.slice(0, maxPreset)
  const setMines = (mines: number): void => {
    game.setOptions({ mines })
    setPreset((p) => p.slice(0, FIELDS - mines))
  }
  const press = (index: number): void => {
    if (picking && !locked) setPreset((p) => (p.includes(index) ? p.filter((i) => i !== index) : p.length < maxPreset ? [...p, index] : p))
    else if (running) void game.act({ type: 'open', index })
  }
  const random = (): void => {
    const free = Array.from({ length: FIELDS }, (_, i) => i).filter((i) => !view!.opened.includes(i))
    void game.act({ type: 'open', index: free[Math.floor(Math.random() * free.length)]! })
  }

  return (
    <GameFrame
      id="mines"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain(game, { type: 'cashout' }, 'Decke eine Kachel auf')}
      secondary={running && <button type="button" className="knopf" disabled={game.status !== 'open'} onClick={random}>Zufällige Kachel</button>}
      auto={auto}
      autoBlocked={chosen.length === 0 ? 'Tippe zuerst Kacheln an' : null}
      autoControls={
        <div className="mines-vorwahl">
          <span className="num">{chosen.length === 0 ? 'Keine Kachel gewählt' : `${chosen.length} gewählt, Ziel ${formatMult(minesMult(o.mines, chosen.length))}`}</span>
          <button type="button" className="knopf geist" disabled={locked || chosen.length === 0} onClick={() => setPreset([])}>Leeren</button>
        </div>
      }
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => press(n - 1)}
      controls={<Slider label="Minen" min={1} max={24} value={o.mines} hint={o.mines} disabled={locked} onChange={setMines} />}
      stage={
        <div className="mines">
          {!picking && view?.positions && game.last ? (
            game.last.payout > 0
              ? <Summary tone="gewinn" left={['Gewonnen', formatMult(game.last.mult)]} right={['Auszahlung', `+${formatAmount(game.last.payout)} ${BRAND.coinCode}`]} />
              : <Summary tone="verlust" left={['Verloren', 'Klinge erwischt']} right={['Auszahlung', `${formatAmount(0)} ${BRAND.coinCode}`]} />
          ) : <LadderHud mult={running ? view.mult : 0} nextMult={running ? view.nextMult : minesMult(o.mines, 1)} note={running ? `${view.opened.length} von ${FIELDS - view.mines}` : undefined} />}
          <div className="mines-feld">
            {Array.from({ length: FIELDS }, (_, i) => {
              const opened = !picking && view?.opened.includes(i)
              const mine = !picking && view?.positions?.includes(i)
              const ended = !picking && view?.positions != null
              const hit = opened && mine
              const label = hit ? 'Mine getroffen' : mine ? 'Mine' : opened ? 'Kristall' : ended ? 'Nicht aufgedeckt, sicher' : picking && chosen.includes(i) ? 'Vorgewählt' : 'Verdeckt'
              return (
                <button
                  key={i}
                  type="button"
                  className={`mine-kachel ${opened || mine ? 'offen' : ''} ${hit ? 'treffer' : ''} ${ended && !opened ? 'blass' : ''} ${picking && chosen.includes(i) ? 'gewaehlt' : ''}`}
                  aria-label={`Kachel ${i + 1}: ${label}`}
                  aria-disabled={picking ? locked : !running || opened}
                  onClick={(e) => { if (running || picking) e.stopPropagation(); press(i) }}
                >
                  {mine ? <RustyBlade /> : opened || ended ? <Crystal /> : null}
                </button>
              )
            })}
          </div>
        </div>
      }
    />
  )
}
