import { BRAND } from '../../config/brand.ts'
import { useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { formatAmount, formatCompact, formatMult, payoutFor } from '../../core/money/money.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { LevelPicker } from '../shared/ladder.tsx'
import { useGame, type PlayResult } from '../shared/useGame.ts'
import { KENO_DRAWS, KENO_MAX_PICKS, KENO_NUMBERS, KENO_RISKS, type KenoRisk } from './config.ts'
import { kenoEngine, kenoMult, type KenoOptions, type KenoState } from './engine.ts'
import './keno.css'

const NUMBERS = Array.from({ length: KENO_NUMBERS }, (_, i) => i + 1)

function randomPicks(count: number): number[] {
  const pool = [...NUMBERS]
  return Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!)
}

/** Auszahlungen der aktuellen Auswahlgröße. Trefferzahlen ohne Auszahlung stehen zusammen im ersten Feld. */
function PayBar({ risk, picks, hits, tone }: { risk: KenoRisk; picks: number; hits: number | null; tone: string }) {
  const mults = Array.from({ length: picks + 1 }, (_, h) => kenoMult(risk, picks, h))
  const first = mults.findIndex((m) => m > 0)
  const cells = mults.slice(first).map((mult, i) => ({ from: first + i, to: first + i, mult }))
  if (first > 0) cells.unshift({ from: 0, to: first - 1, mult: 0 })
  return (
    <ol className="keno-leiste num" aria-label={`Auszahlung bei ${picks} gewählten Zahlen`}>
      {cells.map(({ from, to, mult }) => {
        const active = hits !== null && hits >= from && hits <= to
        const range = from === to ? String(from) : `${from}–${to}`
        return (
          <li key={from} className={active ? `aktiv ${tone}` : mult === 0 ? 'leer-aus' : ''} aria-current={active || undefined} aria-label={`${from === to ? from : `${from} bis ${to}`} Treffer: ${formatMult(mult)}`}>
            <b>{range}</b>
            <span>{formatMult(mult)}</span>
          </li>
        )
      })}
    </ol>
  )
}

function ResultText({ result }: { result: PlayResult }) {
  if (result.payout === 0) return <b className="keno-ergebnis verlust">Verloren, −{formatCompact(result.stake)} {BRAND.coinCode}</b>
  if (result.outcome === 'win') return <b className="keno-ergebnis gewinn">Gewonnen, +{formatCompact(result.payout)} {BRAND.coinCode}</b>
  return <b className="keno-ergebnis">Zurück: {formatCompact(result.payout)} {BRAND.coinCode}</b>
}

export default function View() {
  /** So viele gezogene Zahlen sind schon zu sehen, null ohne Ziehung auf dem Feld */
  const [shown, setShown] = useState<number | null>(null)
  const game = useGame<KenoOptions, KenoState, never, KenoState>(kenoEngine, {
    defaults: { picks: [], risk: 'mittel' },
    async present(view, clock) {
      let count = 0
      setShown(0)
      await clock.tween(1100, 110, (t) => {
        const next = Math.floor(t * KENO_DRAWS)
        if (next === count) return
        play(view.drawn.slice(count, next).some((n) => view.hits.includes(n)) ? 'reveal' : 'tick')
        count = next
        setShown(next)
      })
      await clock.wait(200, 30)
    },
  })
  const { options: o, view, last } = game
  const { picks } = o
  const locked = game.status !== 'idle' || game.auto.running
  const full = picks.length >= KENO_MAX_PICKS
  const drawn = shown === null || !view ? null : view.drawn.slice(0, shown)
  const hits = drawn ? drawn.filter((n) => picks.includes(n)).length : null
  const result = drawn ? last : null

  const change = (next: Partial<KenoOptions>): void => {
    if (locked) return
    setShown(null)
    game.setOptions(next)
  }
  const toggle = (n: number): void => {
    if (picks.includes(n)) change({ picks: picks.filter((p) => p !== n) })
    else if (!full) change({ picks: [...picks, n] })
  }
  const best = picks.length > 0 ? payoutFor(game.stake, kenoMult(o.risk, picks.length, picks.length)) : 0
  const hint = 'Wähle zuerst 1 bis 10 Zahlen'

  return (
    <GameFrame
      id="keno"
      locked={locked}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{
        label: 'Setzen',
        sub: picks.length > 0 ? `Zahlt bis zu ${formatAmount(best)} ${BRAND.coinCode}` : hint,
        kind: 'bet',
        disabled: game.status !== 'idle' || picks.length === 0,
        onPress: () => void game.bet(),
      }}
      secondary={
        <div className="keno-knoepfe">
          <button type="button" className="knopf" disabled={locked} onClick={() => change({ picks: randomPicks(picks.length || KENO_MAX_PICKS) })}>Zufallsauswahl</button>
          <button type="button" className="knopf" disabled={locked || picks.length === 0} onClick={() => change({ picks: [] })}>Leeren</button>
        </div>
      }
      auto={game.auto}
      autoBlocked={picks.length === 0 ? hint : null}
      recent={game.recent}
      onSkip={game.skip}
      onNumber={toggle}
      controls={<LevelPicker label="Risiko" levels={KENO_RISKS} value={o.risk} disabled={locked} onChange={(risk) => change({ risk })} />}
      stage={
        <div className="keno">
          <div className={`keno-feld ${drawn ? 'zeigt' : ''}`} role="group" aria-label="Zahlenfeld">
            {NUMBERS.map((n) => {
              const mine = picks.includes(n)
              const out = drawn?.includes(n) ?? false
              const state = mine ? (out ? 'treffer' : result ? 'fehlgriff' : 'gewaehlt') : out ? 'gezogen' : ''
              const label = { treffer: 'Treffer', fehlgriff: 'gewählt, nicht gezogen', gewaehlt: 'gewählt', gezogen: 'gezogen, nicht gewählt', '': 'nicht gewählt' }[state]
              return (
                <button
                  key={n}
                  type="button"
                  className={`keno-kachel ${state}`}
                  aria-label={`Zahl ${n}: ${label}`}
                  aria-pressed={mine}
                  aria-disabled={locked || (full && !mine)}
                  onClick={(e) => { if (!locked) e.stopPropagation(); toggle(n) }}
                >
                  <span>{n}</span>
                </button>
              )
            })}
          </div>
          <div className="keno-fuss">
            <p className="keno-stand num">
              <span>{hits === null ? `${picks.length} von ${KENO_MAX_PICKS} gewählt` : `${hits} Treffer`}</span>
              {result ? <ResultText result={result} /> : <span className="leise">{drawn ? `${drawn.length} von ${KENO_DRAWS} gezogen` : 'Treffer und Auszahlung'}</span>}
            </p>
            {picks.length > 0
              ? <PayBar risk={o.risk} picks={picks.length} hits={hits} tone={result ? (result.outcome === 'win' ? 'gewonnen' : 'beendet') : ''} />
              : <p className="keno-leer">Tippe auf bis zu {KENO_MAX_PICKS} Zahlen</p>}
          </div>
        </div>
      }
    />
  )
}
