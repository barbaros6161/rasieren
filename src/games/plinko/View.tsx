import { useEffect, useRef, useState } from 'react'
import { LIMITS } from '../../config/limits.ts'
import { play } from '../../core/audio/audio.ts'
import { formatMult } from '../../core/money/money.ts'
import { Segmented } from '../../ui/controls.tsx'
import type { Clock } from '../shared/clock.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { LevelPicker } from '../shared/ladder.tsx'
import { useGame } from '../shared/useGame.ts'
import { PLINKO_ROWS, type PlinkoRows } from './config.ts'
import { plinkoEngine, plinkoSlotMult, type PlinkoOptions, type PlinkoState } from './engine.ts'
import './plinko.css'

interface Ball {
  path: number[]
  start: number
  length: number
  clock: Clock
}

/** Kurze Beschriftung, damit auch 17 Fächer auf ein Handy passen */
const slotLabel = (e4: number): string => {
  const v = e4 / 10_000
  return v >= 1000 ? `${v / 1000}k` : v.toLocaleString('de-DE', { maximumFractionDigits: 2 })
}

/** Zeichnet Stifte und alle fallenden Kugeln. Läuft nur, solange Kugeln unterwegs sind. */
class Board {
  private readonly balls = new Set<Ball>()
  private readonly glow = new Map<string, number>()
  private frame = 0
  private rows: PlinkoRows = 16
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
  }

  setRows(rows: PlinkoRows): void {
    this.rows = rows
    this.draw(performance.now())
  }

  add(ball: Ball): void {
    this.balls.add(ball)
    if (this.frame === 0) this.frame = requestAnimationFrame(this.tick)
  }

  remove(ball: Ball): void {
    this.balls.delete(ball)
  }

  stop(): void {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }

  private readonly tick = (now: number): void => {
    this.draw(now)
    this.frame = this.balls.size > 0 || this.glow.size > 0 ? requestAnimationFrame(this.tick) : 0
  }

  draw(now: number): void {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (w === 0) return
    const ratio = Math.min(devicePixelRatio, 3)
    if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
      this.canvas.width = Math.round(w * ratio)
      this.canvas.height = Math.round(h * ratio)
    }
    const g = this.canvas.getContext('2d')!
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
    g.clearRect(0, 0, w, h)
    const n = this.rows
    const dx = w / (n + 1)
    const top = 16
    const dy = (h - top - 6) / n
    const pinY = (row: number): number => top + row * dy
    const r = Math.min(3.2, dx * 0.13)

    for (const [key, until] of this.glow) if (until < now) this.glow.delete(key)
    for (let row = 0; row < n; row++)
      for (let i = 0; i <= row + 2; i++) {
        const lit = this.glow.get(`${row}-${i}`)
        const x = w / 2 + (i - (row + 2) / 2) * dx
        if (x < r || x > w - r) continue
        g.fillStyle = lit ? '#ffffff' : '#7b8b99'
        g.beginPath()
        g.arc(x, pinY(row), lit ? r * 1.5 : r, 0, Math.PI * 2)
        g.fill()
      }

    const size = Math.min(8, dx * 0.32)
    for (const ball of this.balls) {
      // Eine Reihe je Zeitabschnitt, dazu der Fall in die erste Reihe
      const t = Math.min(ball.path.length, Math.max(0, ((now - ball.start) / ball.length) * ball.path.length))
      const row = Math.min(ball.path.length - 1, Math.floor(t))
      const part = t - row
      let rights = 0
      for (let i = 0; i < row; i++) rights += ball.path[i]!
      const from = rights - row / 2
      const to = from + (ball.path[row]! ? 0.5 : -0.5)
      const x = w / 2 + (from + (to - from) * part) * dx
      // Kleiner Hüpfer vom Stift, danach freier Fall bis zur nächsten Reihe
      const y = pinY(row) - size - r + dy * part * part - Math.sin(Math.PI * part) * dy * 0.28
      if (part < 0.35 && !ball.clock.turbo) this.glow.set(`${row}-${rights + 1}`, now + 90)
      g.fillStyle = '#e8f7ff'
      g.beginPath()
      g.arc(x, y, size, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#7fd4f5'
      g.beginPath()
      g.arc(x + size * 0.18, y + size * 0.2, size * 0.62, 0, Math.PI * 2)
      g.fill()
    }
  }
}

export default function View() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const board = useRef<Board | null>(null)
  const [landed, setLanded] = useState<{ slot: number; key: number } | null>(null)
  const count = useRef(0)
  const [falling, setFalling] = useState(0)

  const game = useGame<PlinkoOptions, PlinkoState, never, PlinkoState>(plinkoEngine, {
    defaults: { rows: 12, risk: 'mittel' },
    parallel: LIMITS.plinkoBalls,
    async present(view, clock) {
      const ball: Ball = { path: view.path, start: performance.now(), length: clock.turbo ? 170 : 1350, clock }
      setFalling((f) => f + 1)
      board.current?.add(ball)
      await clock.wait(ball.length, ball.length)
      board.current?.remove(ball)
      setFalling((f) => f - 1)
      setLanded({ slot: view.slot, key: ++count.current })
      play('tick')
    },
  })
  const { options: o } = game

  useEffect(() => {
    const b = new Board(canvas.current!)
    board.current = b
    const observer = new ResizeObserver(() => b.draw(performance.now()))
    observer.observe(canvas.current!)
    return () => {
      observer.disconnect()
      b.stop()
    }
  }, [])
  useEffect(() => {
    board.current?.setRows(o.rows)
  }, [o.rows])

  const busy = falling > 0 || game.auto.running
  const mults = Array.from({ length: o.rows + 1 }, (_, i) => plinkoSlotMult(o.rows, o.risk, i))
  const change = (c: Partial<PlinkoOptions>): void => {
    game.setOptions(c)
    setLanded(null)
  }
  return (
    <GameFrame
      id="plinko"
      locked={game.auto.running || game.status === 'loading'}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Kugel fallen lassen', sub: falling > 1 ? `${falling} unterwegs` : undefined, kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      autoBlocked={falling > 0 && !game.auto.running ? 'Warte, bis alle Kugeln liegen' : null}
      recent={game.recent}
      onSkip={game.skip}
      controls={
        <>
          <LevelPicker label="Risiko" value={o.risk} disabled={busy} onChange={(risk) => change({ risk })} />
          <Segmented label="Reihen" value={o.rows} disabled={busy} onChange={(rows) => change({ rows })} options={PLINKO_ROWS.map((r) => ({ value: r, label: String(r) }))} />
        </>
      }
      stage={
        <div className="plinko">
          <canvas ref={canvas} aria-label={`Plinko mit ${o.rows} Reihen`} role="img" />
          <ol className="plinko-faecher num" data-reihen={o.rows}>
            {mults.map((m, i) => {
              const edge = Math.abs(i - o.rows / 2) / (o.rows / 2)
              const hit = landed?.slot === i
              return (
                <li key={hit ? `${i}-${landed.key}` : i} className={hit ? 'getroffen' : ''} style={{ '--stufe': `${Math.round(edge * 100)}%` } as React.CSSProperties} aria-label={formatMult(m)}>
                  {slotLabel(m)}
                </li>
              )
            })}
          </ol>
        </div>
      }
    />
  )
}
