import { BRAND } from '../../config/brand.ts'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { showError, useApp } from '../../app/store.ts'
import type { GameId } from '../../core/engine/types.ts'
import { formatAmount, formatCompact, formatMult, formatSigned } from '../../core/money/money.ts'
import { loadStats, roundsSince } from '../../core/rounds/service.ts'
import type { DailyStat, Round, Streak } from '../../core/storage/db.ts'
import { GAME_BY_ID } from '../../games/registry.tsx'
import { Segmented } from '../../ui/controls.tsx'
import { buildCurve, dayStart, niceTicks, type Point, type Range } from './curve.ts'

const percent = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const pct = (paid: number, wagered: number): string => (wagered === 0 ? '–' : `${percent.format((paid / wagered) * 100)} %`)
const million = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })
/** Achsenwerte sind runde Zahlen, deshalb kürzt die Achse schon ab einer Million ab */
const axis = (v: number): string => {
  const abs = Math.abs(v)
  return (v < 0 ? '−' : '') + (abs >= 1e8 && abs < 1e9 ? `${million.format(abs / 1e8)} Mio.` : formatCompact(abs).replace(/,00$/, ''))
}
const dayFormat = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' })
const longDay = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })

const H = 220
const EDGE = { top: 14, right: 14, bottom: 26 }

function NetChart({ points, range }: { points: Point[]; range: Range }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry!.contentRect.width))))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const label = (t: number): string => (range === 'heute' ? timeFormat.format(t) : dayFormat.format(t))
  const nets = points.map((p) => p.net)
  const ticks = niceTicks(Math.min(...nets), Math.max(...nets))
  const [lo, hi] = [ticks[0]!, ticks.at(-1)!]
  // Der linke Rand richtet sich nach der längsten Beschriftung (Schrift 11,5 px, Ziffern rund 7 px breit)
  const PAD = { ...EDGE, left: Math.max(40, Math.max(...ticks.map((v) => axis(v).length)) * 7 + 12) }
  const [t0, t1] = [points[0]!.time, Math.max(points.at(-1)!.time, points[0]!.time + 1)]
  const x = (t: number): number => PAD.left + ((t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right)
  const y = (v: number): number => PAD.top + ((hi - v) / (hi - lo)) * (H - PAD.top - PAD.bottom)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.time).toFixed(1)} ${y(p.net).toFixed(1)}`).join('')
  const last = points.at(-1)!
  const active = hover === null ? null : points[hover]!

  const move = (e: PointerEvent): void => {
    const px = e.clientX - box.current!.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => { if (Math.abs(x(p.time) - px) < Math.abs(x(points[best]!.time) - px)) best = i })
    setHover(best)
  }
  const step = (d: number): void => setHover((h) => Math.min(points.length - 1, Math.max(0, (h ?? points.length - 1) + d)))
  return (
    <div className="diagramm" ref={box}>
      <svg
        width={width}
        height={H}
        role="img"
        tabIndex={0}
        aria-label={`Nettoergebnis, aktuell ${formatSigned(last.net)} ${BRAND.coinCode}. Werte auch in der Tabelle darunter.`}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
          if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
        }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'nulllinie' : 'raster'} />
            <text x={PAD.left - 8} y={y(v)} dy="0.32em" textAnchor="end">{axis(v)}</text>
          </g>
        ))}
        <text x={PAD.left} y={H - 6}>{label(range === 'heute' ? t0 : points[Math.min(1, points.length - 1)]!.time)}</text>
        <text x={width - PAD.right} y={H - 6} textAnchor="end">{range === 'heute' ? 'jetzt' : 'heute'}</text>
        <path d={path} className="kurve" />
        {active && <line x1={x(active.time)} x2={x(active.time)} y1={PAD.top} y2={H - PAD.bottom} className="fadenkreuz" />}
        <circle cx={x((active ?? last).time)} cy={y((active ?? last).net)} r="4.5" className="punkt" />
      </svg>
      {active && (
        <div className="diagramm-hinweis num" style={{ left: Math.min(width - 140, Math.max(0, x(active.time) - 66)) }} role="status">
          <b>{formatSigned(active.net)} {BRAND.coinCode}</b>
          <span>{range === 'heute' ? timeFormat.format(active.time) : longDay.format(active.time)}</span>
        </div>
      )}
    </div>
  )
}

interface Row { gameId: GameId; rounds: number; wagered: number; paid: number; maxWin: number; maxMultiplier: number }

export function Stats() {
  const profile = useApp((s) => s.profile!)
  const [data, setData] = useState<{ days: DailyStat[]; streaks: Streak[]; today: Round[]; now: number } | null>(null)
  const [range, setRange] = useState<Range>('7')
  useEffect(() => {
    void (async () => {
      const now = Date.now()
      const [stats, today] = await Promise.all([loadStats(profile.id), roundsSince(profile.id, dayStart(now))])
      setData({ ...stats, today, now })
    })().catch(showError)
  }, [profile.id, profile.balance])

  const rows = useMemo(() => {
    const map = new Map<GameId, Row>()
    for (const d of data?.days ?? []) {
      const r = map.get(d.gameId) ?? { gameId: d.gameId, rounds: 0, wagered: 0, paid: 0, maxWin: 0, maxMultiplier: 0 }
      r.rounds += d.rounds
      r.wagered += d.wagered
      r.paid += d.paid
      r.maxWin = Math.max(r.maxWin, d.maxWin)
      r.maxMultiplier = Math.max(r.maxMultiplier, d.maxMultiplier)
      map.set(d.gameId, r)
    }
    return [...map.values()].sort((a, b) => b.wagered - a.wagered)
  }, [data])
  const points = useMemo(() => (data ? buildCurve(range, data.days, data.today, data.now) : []), [data, range])

  if (!data) return <div className="lade" aria-busy="true" />
  if (rows.length === 0)
    return <div className="leer"><h3>Noch keine Statistik</h3><p>Nach deiner ersten Runde siehst du hier Ergebnis, Quote und Serien.</p><a className="knopf" href="#/">Zur Lobby</a></div>

  const wagered = rows.reduce((a, r) => a + r.wagered, 0)
  const paid = rows.reduce((a, r) => a + r.paid, 0)
  const expected = rows.reduce((a, r) => a + r.wagered * GAME_BY_ID[r.gameId].rtpValue, 0) / wagered
  const all = data.streaks.find((s) => s.gameId === 'alle')
  const net = paid - wagered
  const maxWin = Math.max(...rows.map((r) => r.maxWin))
  const tiles: [string, string, string?][] = [
    ['Runden', rows.reduce((a, r) => a + r.rounds, 0).toLocaleString('de-DE')],
    ['Gesamteinsatz', formatCompact(wagered)],
    ['Gesamtauszahlung', formatCompact(paid)],
    ['RTP tatsächlich', pct(paid, wagered), `rechnerisch ${percent.format(expected)} %`],
    ['Höchster Gewinn', maxWin > 0 ? `+${formatCompact(maxWin)}` : '–'],
    ['Höchster Multiplikator', formatMult(Math.max(...rows.map((r) => r.maxMultiplier)))],
    ['Längste Gewinnserie', String(all?.maxWin ?? 0)],
    ['Längste Verlustserie', String(all?.maxLoss ?? 0)],
  ]
  return (
    <section className="statistik">
      <div className="karte">
        <div className="diagramm-kopf">
          <div><h2>Nettoergebnis</h2><p className="leise klein">Ohne Aufladungen</p></div>
          <b className={`num ${net > 0 ? 'gewinn' : net < 0 ? 'verlust' : ''}`}>{formatSigned(net)} {BRAND.coinCode}<small className="leise">gesamt</small></b>
        </div>
        <Segmented hideLabel label="Zeitraum" value={range} onChange={setRange} options={[{ value: 'heute', label: 'Heute' }, { value: '7', label: '7 Tage' }, { value: '30', label: '30 Tage' }, { value: 'alle', label: 'Gesamt' }]} />
        {points.length > 1 ? <NetChart key={range} points={points} range={range} /> : <p className="leise diagramm-leer">In diesem Zeitraum gibt es keine Runden.</p>}
        {points.length > 1 && (
          <details>
            <summary>Als Tabelle</summary>
            <div className="diagramm-tabelle">
              <table className="tabelle">
                <thead><tr><th>{range === 'heute' ? 'Zeit' : 'Tag'}</th><th>Nettoergebnis</th></tr></thead>
                <tbody>{points.slice(1).slice(-60).reverse().map((p, i) => <tr key={i}><td>{range === 'heute' ? timeFormat.format(p.time) : longDay.format(p.time)}</td><td>{formatSigned(p.net)}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
        )}
      </div>
      <dl className="kennzahlen">
        {tiles.map(([k, v, note]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd>{note && <dd className="leise klein num">{note}</dd>}</div>)}
      </dl>
      <div className="karte">
        <h2>Je Spiel</h2>
        <div className="rollbar" tabIndex={0} role="region" aria-label="Auswertung je Spiel">
          <table className="tabelle breit">
            <thead><tr><th>Spiel</th><th>Runden</th><th>Einsatz</th><th>Netto</th><th>RTP</th><th>Rechnerisch</th><th>Höchster Gewinn</th><th>Höchster Mult.</th><th>Serien (G/V)</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const meta = GAME_BY_ID[r.gameId]
                const s = data.streaks.find((x) => x.gameId === r.gameId)
                return (
                  <tr key={r.gameId}>
                    <td>{meta.name}</td>
                    <td>{r.rounds.toLocaleString('de-DE')}</td>
                    <td>{formatAmount(r.wagered)}</td>
                    <td>{formatSigned(r.paid - r.wagered)}</td>
                    <td>{pct(r.paid, r.wagered)}</td>
                    <td>{meta.rtp.replace(' bei Basisstrategie', '')}</td>
                    <td>{r.maxWin > 0 ? `+${formatAmount(r.maxWin)}` : '–'}</td>
                    <td>{formatMult(r.maxMultiplier)}</td>
                    <td>{s?.maxWin ?? 0} / {s?.maxLoss ?? 0}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
