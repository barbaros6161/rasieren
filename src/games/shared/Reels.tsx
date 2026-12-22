import { BRAND } from '../../config/brand.ts'
import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { BIG_WIN, type PlayResult } from './useGame.ts'

export interface ReelsProps {
  /** Walze für Walze, je von oben nach unten: Index = Walze × 3 + Reihe */
  grid: readonly number[]
  symbols: readonly ComponentType[]
  names: readonly string[]
  /** So viele Walzen stehen bereits; gleich der Walzenzahl, wenn alles ruht */
  stopped: number
  hits?: ReadonlySet<number>
  /** Zellen, die gerade verschwinden (Lawinen) */
  gone?: ReadonlySet<number>
  /** Zellen, die gerade nachrücken (Lawinen) */
  falling?: ReadonlySet<number>
  /** Gewinnlinien als Reihe je Walze */
  lines?: readonly (readonly number[])[]
}

/** Gemeinsame Walzendarstellung. Die Drehung ist reine Anzeige, das Ergebnis steht vorher fest. */
export function Reels({ grid, symbols, names, stopped, hits, gone, falling, lines }: ReelsProps) {
  const reels = grid.length / 3
  // Zufällige Bänder nur fürs Auge, je Einbau einmal gemischt
  const bands = useMemo(() => Array.from({ length: reels }, () => Array.from({ length: 5 }, () => Math.floor(Math.random() * symbols.length))), [reels, symbols.length])
  const showHits = hits !== undefined && hits.size > 0
  const text = Array.from({ length: 3 }, (_, y) => Array.from({ length: reels }, (_, r) => names[grid[r * 3 + y]!]).join(', ')).join('. ')
  return (
    <div className={`walzen ${showHits ? 'wertung' : ''}`} style={{ '--walzen': reels } as React.CSSProperties} role="img" aria-label={stopped < reels ? 'Walzen drehen sich' : `Walzen, von oben: ${text}`}>
      {Array.from({ length: reels }, (_, r) => {
        const spinning = r >= stopped
        return (
          <div key={r} className={`walze ${spinning ? 'dreht' : 'haelt'}`}>
            <div className="walze-inhalt">
              {[0, 1, 2].map((y) => {
                const i = r * 3 + y
                const Symbol = symbols[grid[i]!]!
                return (
                  <div key={`${y}-${grid[i]}-${falling?.has(i) ? 'f' : ''}`} className={`zelle ${hits?.has(i) ? 'treffer' : ''} ${gone?.has(i) ? 'weg' : ''} ${falling?.has(i) ? 'faellt' : ''}`}>
                    <Symbol />
                  </div>
                )
              })}
            </div>
            {spinning && (
              <div className="walze-band" aria-hidden="true" style={{ animationDelay: `${-r * 70}ms` }}>
                {[...bands[r]!, ...bands[r]!].map((s, i) => {
                  const Symbol = symbols[s]!
                  return <div className="zelle" key={i}><Symbol /></div>
                })}
              </div>
            )}
          </div>
        )
      })}
      {lines && lines.length > 0 && (
        <svg className="linien" viewBox={`0 0 ${reels * 20} 60`} preserveAspectRatio="none" aria-hidden="true">
          {lines.map((rows, i) => <polyline key={i} points={rows.map((row, reel) => `${reel * 20 + 10},${row * 20 + 10}`).join(' ')} />)}
        </svg>
      )}
    </div>
  )
}

/** Ab 20× Einsatz. Ein Tipp schließt sie sofort, sonst verschwindet sie von selbst. */
export function BigWin({ result, onClose }: { result: PlayResult | null; onClose: () => void }) {
  const [closed, setClosed] = useState<number | null>(null)
  const id = result?.id ?? null
  const show = result !== null && result.mult >= BIG_WIN && closed !== id
  useEffect(() => {
    if (!show) return
    const timer = setTimeout(() => setClosed(id), 6000)
    return () => clearTimeout(timer)
  }, [show, id])
  if (!show) return null
  const title = result.mult >= 10_000_000 ? 'Meisterschnitt' : result.mult >= 1_000_000 ? 'Messerscharf' : 'Großer Gewinn'
  return (
    <button type="button" className="grossgewinn num" onClick={(e) => { e.stopPropagation(); setClosed(id); onClose() }}>
      <span className="display">{title}</span>
      <b>{formatMult(result.mult)}</b>
      <span>+{formatAmount(result.payout)} {BRAND.coinCode}</span>
      <small>Tippen zum Schließen</small>
    </button>
  )
}
