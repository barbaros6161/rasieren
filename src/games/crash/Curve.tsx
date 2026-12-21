import { useEffect, useRef } from 'react'
import { formatMult } from '../../core/money/money.ts'
import { CRASH_RATE, crashTime, crashValue } from './engine.ts'
import { useCrash } from './controller.ts'

const axis = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** Schritt für 3 bis 5 glatte Achsenwerte */
function niceStep(span: number, count: number): number {
  const raw = span / count
  const base = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((m) => m * base).find((s) => s >= raw)!
}

function draw(canvas: HTMLCanvasElement, seconds: number, crashed: boolean): void {
  const { clientWidth: w, clientHeight: h } = canvas
  if (w === 0) return
  const ratio = Math.min(devicePixelRatio, 3)
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  const g = canvas.getContext('2d')!
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.clearRect(0, 0, w, h)
  const pad = { left: 46, right: 26, top: 24, bottom: 26 }
  const value = Math.exp(CRASH_RATE * seconds)
  const maxT = Math.max(8, seconds * 1.04)
  const maxM = Math.max(1.8, 1 + (value - 1) * 1.12)
  const x = (t: number): number => pad.left + (t / maxT) * (w - pad.left - pad.right)
  const y = (m: number): number => h - pad.bottom - ((m - 1) / (maxM - 1)) * (h - pad.top - pad.bottom)

  g.font = '12px Inter, system-ui, sans-serif'
  g.fillStyle = '#9aa8b6'
  g.strokeStyle = '#2b3641'
  g.lineWidth = 1
  g.textBaseline = 'middle'
  g.textAlign = 'right'
  const stepM = niceStep(maxM - 1, 4)
  for (let m = 1; m <= maxM; m += stepM) {
    g.beginPath()
    g.moveTo(pad.left, y(m))
    g.lineTo(w - pad.right, y(m))
    g.stroke()
    g.fillText(`${axis.format(m)}×`, pad.left - 8, y(m))
  }
  g.textAlign = 'center'
  const stepT = niceStep(maxT, 4)
  for (let t = stepT; t <= maxT; t += stepT) g.fillText(`${axis.format(t)} s`, x(t), h - 11)
  if (seconds <= 0) return

  const color = crashed ? '#ff8a80' : '#7fd4f5'
  g.beginPath()
  g.moveTo(x(0), y(1))
  const steps = 60
  for (let i = 1; i <= steps; i++) {
    const t = (seconds * i) / steps
    g.lineTo(x(t), y(Math.exp(CRASH_RATE * t)))
  }
  g.strokeStyle = color
  g.lineWidth = 4
  g.lineJoin = 'round'
  g.lineCap = 'round'
  g.stroke()
  g.lineTo(x(seconds), y(1))
  g.closePath()
  g.globalAlpha = 0.13
  g.fillStyle = color
  g.fill()
  g.globalAlpha = 1

  // Klingenspitze in Richtung des Anstiegs
  const before = seconds * 0.97
  const angle = Math.atan2(y(value) - y(Math.exp(CRASH_RATE * before)), x(seconds) - x(before))
  g.save()
  g.translate(x(seconds), y(value))
  g.rotate(angle)
  g.beginPath()
  g.moveTo(16, 0)
  g.lineTo(-6, -8)
  g.lineTo(-2, 0)
  g.lineTo(-6, 8)
  g.closePath()
  g.fillStyle = crashed ? '#ff8a80' : '#e8f7ff'
  g.fill()
  g.restore()
}

/** Kurve und große Zahl. Beides wird je Bild direkt gezeichnet, ohne die übrige Oberfläche neu aufzubauen. */
export function Curve() {
  const phase = useCrash((s) => s.phase)
  const startAt = useCrash((s) => s.startAt)
  const crashPoint = useCrash((s) => s.crashPoint)
  const canvas = useRef<HTMLCanvasElement>(null)
  const number = useRef<HTMLOutputElement>(null)

  useEffect(() => {
    const node = canvas.current!
    let frame = 0
    const paint = (): void => {
      const crashed = crashPoint !== null
      const ms = crashed ? crashTime(crashPoint) : phase === 'running' ? Date.now() - startAt : 0
      draw(node, Math.max(0, ms) / 1000, crashed)
      number.current!.textContent = formatMult((crashed ? crashPoint : crashValue(ms)) * 100)
      if (phase === 'running') frame = requestAnimationFrame(paint)
    }
    paint()
    const observer = new ResizeObserver(() => {
      if (phase !== 'running') paint()
    })
    observer.observe(node)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [phase, startAt, crashPoint])

  return (
    <>
      <canvas ref={canvas} className="crash-kurve" aria-hidden="true" />
      <output ref={number} className={`crash-zahl num ${phase === 'crashed' ? 'verlust' : ''}`} aria-live="off">1,00×</output>
    </>
  )
}
