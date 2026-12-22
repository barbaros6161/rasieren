import { BRAND } from '../../config/brand.ts'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { announce } from '../../app/store.ts'
import { play } from '../../core/audio/audio.ts'
import { E4, formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { BigWin, Reels } from '../shared/Reels.tsx'
import { useGame } from '../shared/useGame.ts'
import { useSlotMusic } from '../shared/useSlotMusic.ts'
import type { SlotOptions } from '../slot-nachtgarten/engine.ts'
import { S3_CAP, S3_FREE_SPINS, S3_FREE_START, S3_FREE_STEP, S3_LADDER, S3_MAX_FREE, S3_SCATTER, S3_SYMBOLS } from './config.ts'
import { forgeEngine, type Cascade, type ForgeState } from './engine.ts'
import { Forge, FORGE_SYMBOLS } from './symbols.tsx'
import './schmiede.css'

/** Startbild ohne Gewinn */
const IDLE = [6, 0, 3, 5, 9, 2, 7, 8, 1, 4, 6, 0, 3, 7, 5]
const REELS = 5
const ROWS = 3
const NONE: readonly number[] = []

/** Was gerade zu sehen ist. Der Rundenzustand selbst enthält schon alles bis zum Ende und wird nie direkt gezeigt. */
interface Shown {
  grid: readonly number[]
  /** 0 = Grundspiel, sonst Nummer des Freispiels */
  nr: number
  /** Bis hierhin gewonnene Freispiele */
  of: number
  stopped: number
  hits: readonly number[]
  gone: readonly number[]
  /** Fallhöhe jeder Zelle in Reihen, 0 = liegt still */
  drops: readonly number[]
  /** Zuletzt gewertete Lawine des Spins und ihre Nummer */
  cascade: Cascade | null
  count: number
  mult: number
  /** Laufende Summe in Hundertsteln des Einsatzes */
  sum: number
  stake: number
  /** Einblendung: Zahl neuer Freispiele oder die Obergrenze */
  banner: number | 'cap'
}
const START: Shown = { grid: IDLE, nr: 0, of: 0, stopped: REELS, hits: NONE, gone: NONE, drops: NONE, cascade: null, count: 0, mult: 1, sum: 0, stake: 0, banner: 0 }

const scattersIn = (cells: readonly number[]): number => cells.filter((c) => c === S3_SCATTER).length
const scatterCells = (grid: readonly number[]): number[] => grid.flatMap((c, i) => (c === S3_SCATTER ? [i] : []))

/** Wie viele Reihen jede Zelle nach dem Abräumen gefallen ist: gerutschte Symbole und neue von oberhalb der Walze */
function dropsOf(cleared: readonly number[]): number[] {
  const drops = Array.from({ length: REELS * ROWS }, () => 0)
  for (let r = 0; r < REELS; r++) {
    let write = ROWS - 1
    for (let y = ROWS - 1; y >= 0; y--) if (!cleared.includes(r * ROWS + y)) drops[r * ROWS + write] = write-- - y
    for (let y = write; y >= 0; y--) drops[r * ROWS + y] = write + 1
  }
  return drops
}

/** Fünf Stufen: im Grundspiel fest, in den Freispielen ein mitlaufender Ausschnitt */
function ladder(mult: number, free: boolean): readonly number[] {
  if (!free) return S3_LADDER
  const first = Math.max(S3_FREE_START, mult - 2 * S3_FREE_STEP)
  return S3_LADDER.map((_, i) => first + i * S3_FREE_STEP)
}

/** short: ohne Namen, neben „Überspringen“ ist wenig Platz */
function describe({ wins, mult }: Cascade, short: boolean): string {
  const ways = wins.reduce((a, w) => a + w.ways, 0)
  const pay = wins.reduce((a, w) => a + w.pay, 0)
  const what = short ? '' : wins.length === 1 ? `${S3_SYMBOLS[wins[0]!.symbol]}, ` : `${wins.length} Symbole, `
  return `${what}${ways} ${ways === 1 ? 'Weg' : 'Wege'}: ${formatMult(pay * 100)}${mult > 1 ? ` mal ${mult}` : ''}`
}

export default function View() {
  useSlotMusic('vulkanschmiede')
  const [shown, setShown] = useState(START)
  const game = useGame<SlotOptions, ForgeState, never, ForgeState>(forgeEngine, {
    bigWins: true,
    defaults: {},
    async present(view, clock, { stake }) {
      const show = (change: Partial<Shown>): void => setShown((s) => ({ ...s, ...change }))
      let of = 0
      let sum = 0
      let heat = S3_FREE_START
      spins: for (const [nr, spin] of view.spins.entries()) {
        if (clock.skipped) break
        const free = nr > 0
        // Lange Freispielserien werden ab dem 20. und noch einmal ab dem 60. Spin schneller
        const pace = nr > 60 ? 0.35 : nr > 20 ? 0.55 : 1
        const grids = [...spin.cascades.map((c) => c.grid), spin.final]
        show({ grid: grids[0]!, nr, of, sum, stake, stopped: 0, hits: NONE, gone: NONE, drops: NONE, cascade: null, count: 0, mult: free ? heat : 1, banner: 0 })
        for (let reel = 1; reel <= REELS; reel++) {
          const tense = !free && scattersIn(grids[0]!.slice(0, (reel - 1) * ROWS)) >= 2
          await clock.wait(free ? (reel === 1 ? 260 : 60) * pace : (reel === 1 ? 520 : 180) + (tense ? 160 : 0), reel === 1 ? 80 : 0)
          show({ stopped: reel })
          if (!clock.skipped && (clock.turbo ? reel === REELS : true)) play('reel')
        }
        await clock.wait((free ? 120 : 160) * pace, 20)

        for (const [i, cascade] of spin.cascades.entries()) {
          if (clock.skipped) break spins
          // Jede weitere Lawine folgt etwas dichter
          const beat = pace * Math.max(0.6, 1 - i * 0.08) * (free ? 0.8 : 1)
          sum += cascade.pay
          show({ grid: cascade.grid, hits: cascade.cleared, gone: NONE, drops: NONE, cascade, count: i + 1, mult: cascade.mult, sum })
          play('reveal')
          await clock.wait(520 * beat, 60)
          if (view.capped && sum >= S3_CAP) {
            if (clock.skipped) break spins
            play('cash')
            show({ banner: 'cap' })
            announce(`Obergrenze erreicht: ${formatMult(S3_CAP * 100)}`)
            await clock.wait(2200, 900)
            break
          }
          show({ gone: cascade.cleared })
          await clock.wait(190 * beat, 30)
          if (free) heat = cascade.mult + S3_FREE_STEP
          show({ grid: grids[i + 1]!, hits: NONE, gone: NONE, drops: dropsOf(cascade.cleared), mult: free ? heat : cascade.mult })
          if (!clock.skipped) play('tick')
          await clock.wait(330 * beat, 40)
        }

        if (spin.awarded > 0 && of < S3_MAX_FREE) {
          show({ hits: scatterCells(spin.final), drops: NONE })
          await clock.wait(free ? 450 * pace : 650, 120)
          const banner = Math.min(spin.awarded, S3_MAX_FREE - of)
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
      const nr = view.spins.length - 1
      const cascade = end.cascades.at(-1) ?? null
      const won = view.spins.reduce((n, s) => n + (s.free ? s.cascades.length : 0), 0) - (view.capped ? 1 : 0)
      setShown({
        grid: end.final, nr, of: Math.min(S3_MAX_FREE, view.spins.reduce((n, s) => n + s.awarded, 0)), stopped: REELS, gone: NONE, drops: NONE, cascade, count: end.cascades.length, sum: view.total, stake, banner: 0,
        hits: view.capped ? (cascade?.cleared ?? NONE) : NONE,
        mult: nr > 0 ? S3_FREE_START + won * S3_FREE_STEP : (cascade?.mult ?? 1),
      })
    },
  })

  // Reels kennt nur „fällt“, nicht wie tief. Die Fallhöhe je Zelle kommt deshalb als Variable dazu.
  const stage = useRef<HTMLDivElement>(null)
  const { drops } = shown
  useLayoutEffect(() => {
    stage.current?.querySelectorAll<HTMLElement>('.walze-inhalt > .zelle').forEach((cell, i) => cell.style.setProperty('--fall', String(drops[i] ?? 0)))
  }, [drops])

  const { last } = game
  const { nr, of, stopped, grid, banner, cascade, mult } = shown
  const busy = game.status === 'busy'
  const free = nr > 0 || (typeof banner === 'number' && banner > 0)
  const capped = last !== null && last.mult >= S3_CAP * 100
  const tense = busy && !free && stopped < REELS && scattersIn(grid.slice(0, stopped * ROWS)) >= 2
  // Während der Einblendung „10 Freispiele“ gilt schon die neue Leiter
  const active = free && nr === 0 ? S3_FREE_START : mult
  const steps = ladder(active, free)

  let note: ReactNode = 'Gewinn ab 3 gleichen Symbolen von links'
  if (busy) note = cascade ? describe(cascade, free) : nr > 0 ? 'Bisher gewonnen' : ' '
  else if (capped) note = 'Obergrenze erreicht'
  else if (last && nr > 0) note = `${of} Freispiele`
  else if (last) note = shown.count === 0 ? 'Kein Gewinn' : shown.count === 1 ? '1 Lawine' : `${shown.count} Lawinen`

  return (
    <GameFrame
      id="vulkanschmiede"
      locked={game.status !== 'idle' || game.auto.running}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: busy && free ? 'Freispiele laufen' : 'Drehen', kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      stage={
        <div ref={stage} className={`automat schmiede ${free ? 'frei' : ''} ${tense ? 'spannung' : ''}`}>
          <Scene />
          <div className="automat-kopf">
            {free ? (
              <>
                <span className="num">{nr > 0 ? <>Freispiel <b>{nr}</b> von <b>{of}</b></> : `${of} Freispiele`}</span>
                <span className="schmiede-hinweis">+{S3_FREE_STEP} je Lawine</span>
              </>
            ) : (
              <>
                <span>{ROWS ** REELS} Wege</span>
                <span className="schmiede-hinweis"><Forge /> ab 3: {S3_FREE_SPINS} Freispiele</span>
              </>
            )}
          </div>
          <div className="schmiede-leiter num" role="img" aria-label={`Multiplikator ×${active}`}>
            {steps.map((step) => <div key={step} className={step === active ? 'an' : step < active ? 'war' : ''}><span>×{step}</span></div>)}
          </div>
          <Reels
            grid={grid}
            symbols={FORGE_SYMBOLS}
            names={S3_SYMBOLS}
            stopped={stopped}
            hits={new Set(shown.hits)}
            gone={new Set(shown.gone)}
            falling={new Set(drops.flatMap((d, i) => (d > 0 ? [i] : [])))}
          />
          <div className="schmiede-fuss num">
            <p>
              <small>{note}</small>
              {last && last.payout > 0 ? (
                <b className={last.outcome === 'win' ? 'gewinn' : ''}>{last.outcome === 'win' ? '+' : ''}{formatAmount(last.payout)} {BRAND.coinCode} · {formatMult(last.mult)}</b>
              ) : busy && (nr > 0 || shown.sum > 0) && (
                <b className={shown.sum * 100 > E4 ? 'gewinn' : ''}>{formatAmount(payoutFor(shown.stake, shown.sum * 100))} {BRAND.coinCode}</b>
              )}
            </p>
            {busy && free && <button type="button" onClick={(e) => { e.stopPropagation(); game.skip() }}>Überspringen</button>}
          </div>
          {banner !== 0 && (
            <div className="schmiede-tafel" key={`${nr}-${of}-${banner}`}>
              {banner === 'cap' ? (
                <>
                  <span>Obergrenze erreicht</span>
                  <b className="display">{formatMult(S3_CAP * 100)}</b>
                  <span>Mehr gibt die Schmiede nicht her. Die Runde endet hier.</span>
                </>
              ) : (
                <>
                  <Forge />
                  <b className="display">{nr > 0 ? '+' : ''}{banner} Freispiele</b>
                  <span>{nr > 0 ? 'Der Multiplikator bleibt erhalten' : `Multiplikator ab ×${S3_FREE_START}, er steigt mit jeder Lawine`}</span>
                </>
              )}
            </div>
          )}
          <BigWin result={last} onClose={game.skip} />
        </div>
      }
    />
  )
}

/** Schwarzer Fels mit Glutadern. In den Freispielen steigt die Lava. */
const Scene = () => (
  <>
    <svg className="schmiede-szene" viewBox="0 0 360 340" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-10-10h64L40 40l8 70-26 70 8 82-14 88h-26zM370-10h-58l12 50-8 70 26 70-8 82 14 88h22z" fill="#1c1210" />
      <path d="M-10-10h38L20 40l10 70-22 70 6 82-12 88h-12zM370-10h-34l6 50-12 70 22 70-6 82 12 88h12z" fill="#291814" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M26 44l12 66-26 70 6 82-14 76M334 44l-12 66 26 70-6 82 14 76" stroke="#ff4d14" strokeWidth="6" vectorEffect="non-scaling-stroke" opacity="0.22" />
        <path d="M26 44l12 66-26 70 6 82-14 76M334 44l-12 66 26 70-6 82 14 76" stroke="#ff7a2a" strokeWidth="1.600" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
    <svg className="schmiede-szene lava" viewBox="0 0 360 340" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-10 350v-60c22-10 34 8 58 4s30-18 56-12 34 16 60 12 34-16 58-12 36 16 62 12 40-16 86-6v62z" fill="#8c2209" />
      <path d="M-10 350v-54c26-8 40 6 66 2s34-10 60-6 40 14 68 8 42-14 68-8 46 12 118-2v60z" fill="#430f06" />
      <path d="M-10 290c22-10 34 8 58 4s30-18 56-12 34 16 60 12 34-16 58-12 36 16 62 12 40-16 86-6" stroke="#ff8a34" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none" />
      <path d="M22 262h.1M338 250h.1M12 214h.1M350 196h.1M30 236h.1M330 226h.1" stroke="#ffc069" strokeWidth="4" strokeLinecap="round" />
    </svg>
  </>
)
