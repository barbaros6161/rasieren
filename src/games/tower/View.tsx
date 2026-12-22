import { useLayoutEffect, useRef, useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { LadderHud, ladderMain, LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { TOWER_FLOORS, TOWER_RULES, towerEngine, towerMult, type TowerAction, type TowerOptions, type TowerState, type TowerView } from './engine.ts'
import './tower.css'

const Up = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7" /></svg>
const Check = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.500 12.500 5 5L19.500 7" /></svg>
/** Falle: drei Stacheln auf einer Leiste */
const Spikes = () => <svg className="voll" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21v-3L5.500 4 9 18l3-14 3 14 3.500-14L22 18v3z" /></svg>
const Safe = () => <svg className="voll" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9h8l2 2v4H7z" /></svg>

export default function View() {
  const [preset, setPreset] = useState<number[]>([])
  // Bewegt wird nur nach einer eigenen Aktion, nicht beim Laden einer offenen Runde
  const [moving, setMoving] = useState(false)
  // Nach einem Stufenwechsel steht wieder ein leerer Turm da
  const [cleared, setCleared] = useState(false)
  const game = useGame<TowerOptions, TowerState, TowerAction, TowerView>(towerEngine, {
    defaults: { level: 'leicht' },
    async present(next, clock, { action }) {
      setMoving(action !== null)
      setCleared(false)
      if (action?.type === 'pick') play(next.status === 'lost' ? 'crash' : 'reveal')
      if (action && next.status === 'won') play('cash')
      if (game.auto.running) await clock.wait(170, 0)
      if (next.status === 'lost') await clock.wait(280, 60)
    },
    autoAction: (v) => {
      const field = chosen[v.picks.length]
      return field === undefined ? { type: 'cashout' } : { type: 'pick', field }
    },
  })
  const { view, options: o, auto, last } = game
  const { fields, safe } = TOWER_RULES[o.level]
  const running = view?.status === 'open'
  const picking = auto.mode === 'auto' && !running && !auto.running
  const locked = game.status !== 'idle' || auto.running
  const invalid = preset.findIndex((f) => f >= fields)
  const chosen = invalid < 0 ? preset : preset.slice(0, invalid)

  const round = !picking && !cleared && view?.level === o.level ? view : null
  const picks = picking ? chosen : (round?.picks ?? [])
  const lost = round?.status === 'lost'
  const climbed = lost ? picks.length - 1 : picks.length
  const current = Math.min(climbed, TOWER_FLOORS - 1)
  const tappable = picking ? !locked : running && game.status === 'open' && !auto.running

  const press = (field: number): void => {
    if (!tappable || field >= fields) return
    if (picking) setPreset([...chosen.slice(0, current), field])
    else void game.act({ type: 'pick', field })
  }

  // Mit der Tastatur wandert der Fokus in die nächste Etage mit
  const tower = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = document.activeElement
    if (el instanceof HTMLElement && tower.current?.contains(el)) {
      tower.current.querySelector<HTMLElement>(`[data-feld="${current}-${el.dataset.feld!.split('-')[1]}"]`)?.focus({ preventScroll: true })
    }
  }, [current])

  return (
    <GameFrame
      id="turm"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={ladderMain(game, { type: 'cashout' }, 'Wähle ein Feld')}
      secondary={
        picking ? (
          <div className="turm-vorwahl">
            <button type="button" className="knopf" disabled={locked || chosen.length === 0} onClick={() => setPreset(chosen.slice(0, -1))}>Etage zurück</button>
            <button type="button" className="knopf" disabled={locked || chosen.length === 0} onClick={() => setPreset([])}>Leeren</button>
          </div>
        ) : running && (
          <button type="button" className="knopf" disabled={game.status !== 'open'} onClick={() => press(Math.floor(Math.random() * fields))}>Zufälliges Feld</button>
        )
      }
      auto={auto}
      autoBlocked={chosen.length === 0 ? 'Wähle zuerst Felder im Turm' : null}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={(n) => press(n - 1)}
      controls={
        <div className="turm-stufe">
          <LevelPicker value={o.level} disabled={locked} onChange={(level) => { setCleared(true); game.setOptions({ level }) }} />
          <p className="leise klein num">{safe} von {fields} Feldern je Etage sicher, bis {formatMult(towerMult(o.level, TOWER_FLOORS))}</p>
        </div>
      }
      stage={
        <div className={`turm turm-${o.level} ${moving ? 'bewegt' : ''} ${round?.safe ? 'ende' : ''}`}>
          {picking ? (
            <Summary left={['Auswahl', chosen.length === 0 ? 'Noch leer' : chosen.length === 1 ? '1 Etage' : `${chosen.length} Etagen`]} right={['Zahlt', chosen.length === 0 ? '–' : formatMult(towerMult(o.level, chosen.length))]} />
          ) : round?.safe && last ? (
            lost
              ? <Summary tone="verlust" left={['Verloren', `Falle in Etage ${picks.length}`]} right={['Auszahlung', `${formatAmount(0)} KLG`]} />
              : <Summary tone="gewinn" left={['Gewonnen', formatMult(last.mult)]} right={['Auszahlung', `+${formatAmount(last.payout)} KLG`]} />
          ) : (
            <LadderHud mult={round?.mult ?? 0} nextMult={round ? round.nextMult : towerMult(o.level, 1)} note={round ? `Etage ${climbed} von ${TOWER_FLOORS}` : `${TOWER_FLOORS} Etagen`} />
          )}
          <div className="turm-bau" ref={tower}>
            {Array.from({ length: TOWER_FLOORS }, (_, floor) => {
              const mult = formatMult(towerMult(o.level, floor + 1))
              const active = floor === current
              const waits = active && !round?.safe
              const state = waits && (running || picking) ? 'aktiv' : floor < climbed ? 'geschafft' : waits ? 'bereit' : ''
              return (
                <div key={floor} role="group" aria-label={`Etage ${floor + 1}, ${mult}`} className={`turm-etage ${state} ${floor === climbed - 1 ? 'zuletzt' : ''} ${active ? 'hoch' : ''}`}>
                  <span className="turm-mult num" aria-hidden="true">{mult}</span>
                  <div className="turm-felder">
                    {Array.from({ length: fields }, (_, field) => {
                      const picked = picks[floor] === field
                      const trap = round?.safe ? !round.safe[floor]!.includes(field) : false
                      const planned = auto.running && !picked && floor >= climbed && chosen[floor] === field && !round?.safe
                      const open = active && tappable
                      const label = picking ? (picked ? 'vorgewählt' : 'frei')
                        : trap ? (picked ? 'Falle getroffen' : 'Falle')
                          : picked ? 'geschafft'
                            : round?.safe ? 'sicher'
                              : planned ? 'vorgewählt' : 'verdeckt'
                      return (
                        <button
                          key={field}
                          type="button"
                          data-feld={`${floor}-${field}`}
                          className={`turm-feld ${trap ? 'falle' : ''} ${picked ? 'gewaehlt' : ''} ${planned ? 'geplant' : ''}`}
                          aria-label={`Etage ${floor + 1}, Feld ${field + 1}: ${label}`}
                          aria-disabled={!open}
                          tabIndex={active ? 0 : -1}
                          onClick={(e) => { if (open) { e.stopPropagation(); press(field) } }}
                        >
                          {trap ? <Spikes /> : picked ? <Check /> : round?.safe ? <Safe /> : state === 'aktiv' && <Up />}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            <i className="turm-dach" aria-hidden="true" />
          </div>
        </div>
      }
    />
  )
}

/** Kopfzeile für Vorauswahl und Rundenende, gleich hoch wie die laufende Anzeige */
function Summary({ left, right, tone = '' }: { left: [string, string]; right: [string, string]; tone?: string }) {
  return (
    <p className="leiter-hud num">
      <span><small>{left[0]}</small><b className={tone}>{left[1]}</b></span>
      <span><small>{right[0]}</small><b className={tone === 'gewinn' ? tone : ''}>{right[1]}</b></span>
    </p>
  )
}
