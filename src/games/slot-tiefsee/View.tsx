import { BRAND } from '../../config/brand.ts'
import { useState, type ReactNode } from 'react'
import { announce } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { E4, formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { BigWin, Reels } from '../shared/Reels.tsx'
import { useGame } from '../shared/useGame.ts'
import { useSlotMusic } from '../shared/useSlotMusic.ts'
import type { LineWin, SlotOptions } from '../slot-nachtgarten/engine.ts'
import { S2_FREE_SPINS, S2_LINES, S2_MAX_FREE, S2_MULT, S2_SCATTER, S2_SYMBOLS } from './config.ts'
import { seaEngine, type SeaState } from './engine.ts'
import { Porthole, SEA_SYMBOLS } from './symbols.tsx'
import './tiefsee.css'

/** Startbild ohne Gewinn */
const IDLE = [4, 1, 0, 2, 6, 3, 1, 8, 5, 3, 7, 2, 0, 5, 4]
const REELS = 5

/** Was gerade zu sehen ist. Der Rundenzustand selbst enthält schon alle Freispiele und wird nie direkt gezeigt. */
interface Shown {
  grid: readonly number[]
  /** 0 = Grundspiel, sonst Nummer des Freispiels */
  nr: number
  /** Bis hierhin gewonnene Freispiele */
  of: number
  stopped: number
  wins: readonly LineWin[]
  /** Mindestens 3 Bullaugen werden hervorgehoben */
  scatter: boolean
  /** Gewinn des gezeigten Spins und laufende Summe, in Hundertsteln des Einsatzes */
  pay: number
  sum: number
  stake: number
  /** Einblendung: so viele Freispiele kommen dazu */
  banner: number
}
const START: Shown = { grid: IDLE, nr: 0, of: 0, stopped: REELS, wins: [], scatter: false, pay: 0, sum: 0, stake: 0, banner: 0 }

const scattersIn = (cells: readonly number[]): number => cells.filter((c) => c === S2_SCATTER).length

export default function View() {
  useSlotMusic('tiefsee')
  const [shown, setShown] = useState(START)
  const game = useGame<SlotOptions, SeaState, never, SeaState>(seaEngine, {
    bigWins: true,
    defaults: {},
    async present(view, clock, { stake }) {
      const show = (change: Partial<Shown>): void => setShown((s) => ({ ...s, ...change }))
      let of = 0
      let sum = 0
      for (const [nr, spin] of view.spins.entries()) {
        if (clock.skipped) break
        const free = nr > 0
        // Lange Freispielserien werden ab dem 20. und noch einmal ab dem 60. Spin schneller
        const pace = nr > 60 ? 0.35 : nr > 20 ? 0.55 : 1
        show({ grid: spin.grid, nr, of, sum, stake, stopped: 0, wins: [], scatter: false, pay: 0, banner: 0 })
        for (let reel = 1; reel <= REELS; reel++) {
          const tense = !free && scattersIn(spin.grid.slice(0, (reel - 1) * 3)) >= 2
          await clock.wait(free ? (reel === 1 ? 260 : 60) * pace : (reel === 1 ? 520 : 180) + (tense ? 160 : 0), reel === 1 ? 80 : 0)
          show({ stopped: reel })
          if (!clock.skipped && (clock.turbo ? reel === REELS : true)) play('reel')
        }
        const step = Math.min(200, 420 / spin.wins.length)
        if (!free && !clock.turbo && spin.wins.length > 1)
          for (const win of spin.wins) {
            show({ wins: [win], pay: win.pay })
            await clock.wait(step)
          }
        sum += spin.pay
        show({ wins: spin.wins, scatter: spin.awarded > 0, pay: spin.pay, sum })
        if (free && spin.pay > 0 && !clock.skipped) play('reveal')
        await clock.wait(free ? (spin.pay > 0 ? 440 : 160) * pace : 100, free ? 60 : 30)
        if (spin.awarded > 0 && of < S2_MAX_FREE) {
          await clock.wait(500 * pace, 120)
          const banner = Math.min(spin.awarded, S2_MAX_FREE - of)
          of += banner
          if (clock.skipped) break
          play('cash')
          announce(free ? `${banner} weitere Freispiele` : `${banner} Freispiele`)
          show({ banner, of })
          await clock.wait(free ? 1000 * Math.max(0.6, pace) : 1700, free ? 350 : 600)
        }
      }
      // Letzter Stand, auch nach dem Überspringen
      const end = view.spins.at(-1)!
      const count = view.spins.length - 1
      setShown({ grid: end.grid, nr: count, of: count, stopped: REELS, wins: end.wins, scatter: end.awarded > 0, pay: end.pay, sum: view.total, stake, banner: 0 })
    },
  })

  const { last } = game
  const { nr, of, stopped, wins, grid, banner } = shown
  const busy = game.status === 'busy'
  const deep = nr > 0 || banner > 0
  const lines = wins.map((w) => S2_LINES[w.line]!.slice(0, w.count))
  const hits = new Set(lines.flatMap((rows) => rows.map((row, reel) => reel * 3 + row)))
  if (shown.scatter) grid.forEach((c, i) => c === S2_SCATTER && hits.add(i))
  const tense = busy && !deep && stopped < REELS && scattersIn(grid.slice(0, stopped * 3)) >= 2

  let note: ReactNode = 'Drei gleiche von links auf einer Linie gewinnen'
  if (busy && nr > 0) note = shown.pay > 0 ? `${formatMult(shown.pay * 100)} in diesem Freispiel` : 'Bisher gewonnen'
  else if (last && nr > 0) note = `${of} Freispiele`
  else if (wins.length === 1) note = `${wins[0]!.count} × ${S2_SYMBOLS[wins[0]!.symbol]} auf Linie ${wins[0]!.line + 1}`
  else if (wins.length > 1) note = `${wins.length} Gewinnlinien`
  else if (shown.scatter) note = `${scattersIn(grid)} Bullaugen`
  else if (busy) note = ' '
  else if (last) note = 'Kein Gewinn'

  return (
    <GameFrame
      id="tiefsee"
      locked={game.status !== 'idle' || game.auto.running}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: busy && deep ? 'Freispiele laufen' : 'Drehen', kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      stage={
        <div className={`automat tiefsee ${deep ? 'frei' : ''} ${tense ? 'spannung' : ''}`}>
          <Scene />
          <div className="automat-kopf">
            {deep ? (
              <>
                <span className="num">{nr > 0 ? <>Freispiel <b>{nr}</b> von <b>{of}</b></> : `${of} Freispiele`}</span>
                <b className="tiefsee-mal">×{S2_MULT}<span className="sr"> auf alle Liniengewinne</span></b>
              </>
            ) : (
              <>
                <span>{S2_LINES.length} Linien</span>
                <span className="tiefsee-hinweis"><Porthole /> ab 3: {S2_FREE_SPINS} Freispiele</span>
              </>
            )}
            <i className="tiefsee-fortschritt" style={{ transform: `scaleX(${of > 0 ? nr / of : 0})` }} />
          </div>
          <Reels grid={grid} symbols={SEA_SYMBOLS} names={S2_SYMBOLS} stopped={stopped} hits={hits} lines={lines} />
          <div className="tiefsee-fuss num">
            <p>
              <small>{note}</small>
              {last && last.payout > 0 ? (
                <b className={last.outcome === 'win' ? 'gewinn' : ''}>{last.outcome === 'win' ? '+' : ''}{formatAmount(last.payout)} {BRAND.coinCode} · {formatMult(last.mult)}</b>
              ) : busy && nr > 0 ? (
                <b className={shown.sum * 100 > E4 ? 'gewinn' : ''}>{formatAmount(payoutFor(shown.stake, shown.sum * 100))} {BRAND.coinCode}</b>
              ) : busy && shown.pay > 0 && <b>{formatMult(shown.pay * 100)}</b>}
            </p>
            {busy && deep && <button type="button" onClick={(e) => { e.stopPropagation(); game.skip() }}>Überspringen</button>}
          </div>
          {banner > 0 && (
            <div className="tiefsee-tafel" key={`${nr}-${of}`}>
              <Porthole />
              <b className="display">{nr > 0 ? '+' : ''}{banner} Freispiele</b>
              <span>Alle Liniengewinne zählen ×{S2_MULT}</span>
            </div>
          )}
          <BigWin result={last} onClose={game.skip} />
        </div>
      }
    />
  )
}

/** Zwei Wasserschichten: oben fällt Licht ein, in den Freispielen leuchtet nur noch das Leben selbst */
const Scene = () => (
  <>
    <svg className="tiefsee-szene hell" viewBox="0 0 360 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M60-10 10 350h70L104-10zM150-10l-14 360h86L196-10zM252-10l54 360h64L292-10z" fill="#9ff0ea" opacity="0.055" />
      <path d="M-10 350V292c26-14 50-8 76 4 40 18 70 14 112 6 46-9 74 10 108 2 34-9 52-22 84-12v58z" fill="#04191e" />
      <path d="M4 330C-4 304 10 292 3 262M12 338c-4-18 4-26 0-42M356 328c8-26-7-38 1-66M348 338c4-14-4-24 0-40" stroke="#0b3c3c" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M8 58h.1M15 44h.1M349 70h.1M343 50h.1M353 40h.1" stroke="#b9fff6" strokeWidth="5" strokeLinecap="round" opacity="0.28" />
    </svg>
    <svg className="tiefsee-szene tief" viewBox="0 0 360 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M-10 350V312c30-12 60-4 96 4 50 11 92 2 138-4 46-7 92-4 146 8v30z" fill="#010b0e" />
      <g fill="none" strokeLinecap="round">
        <path d="M4 332c-5-24 7-32 2-56M9 338c-2-14 3-18 1-26M356 330c5-24-7-34-1-58M350 338c2-12-3-16-1-24" stroke="#1fd6b8" strokeWidth="2.500" opacity="0.5" />
        <path d="M6 272h.1M355 268h.1" stroke="#b8ffe9" strokeWidth="7" />
        <path d="M172 12h.1M236 24h.1M350 58h.1M6 96h.1M355 150h.1M5 190h.1M118 48h.1M286 46h.1" stroke="#5cf7e0" strokeWidth="3.500" opacity="0.75" />
        <path d="M204 34h.1M352 104h.1M7 142h.1M60 46h.1M354 206h.1" stroke="#c6ff7a" strokeWidth="3" opacity="0.75" />
      </g>
    </svg>
  </>
)
