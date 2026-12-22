import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { countSheet } from '../app/store.ts'
import { BRAND } from '../config/brand.ts'
import { LIMITS } from '../config/limits.ts'
import { clamp, parseDecimal, toInput } from '../core/money/money.ts'
import { Icon } from './Icon.tsx'
import { Toasts } from './Toasts.tsx'

interface DecimalProps {
  label: ReactNode
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  unit?: string
  digits?: number
  disabled?: boolean
  extra?: ReactNode
  hint?: ReactNode
  /** Meldet, ob gerade kein gültiger Wert im Feld steht */
  onEmpty?: (empty: boolean) => void
}

/** Dezimaleingabe mit Komma oder Punkt. Der Wert bleibt immer eine Ganzzahl in kleinsten Einheiten. */
export function DecimalField({ label, value, onChange, min, max, unit, digits = 2, disabled, extra, hint, onEmpty }: DecimalProps) {
  const id = useId()
  const [text, setText] = useState<string | null>(null)
  // Wird das Feld geleert, gilt wieder der Wert von vorher und nicht der letzte Rest der Eingabe
  const before = useRef(value)
  const accept = (raw: string): void => {
    const parsed = parseDecimal(raw, digits)
    onChange(parsed === null ? before.current : clamp(parsed, min, max))
    onEmpty?.(parsed === null)
  }
  return (
    <div className="feld">
      <label htmlFor={id}>
        <span>{label}</span>
        {hint && <span className="num">{hint}</span>}
      </label>
      <div className="eingabe">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          disabled={disabled}
          value={text ?? toInput(value, digits)}
          onFocus={(e) => {
            before.current = value
            const shown = toInput(value, digits)
            setText(shown)
            const input = e.currentTarget
            input.select()
            // Safari hebt die Markierung beim Loslassen wieder auf, deshalb noch einmal ein Bild später.
            // Wurde bis dahin schon getippt, würde sonst die nächste Ziffer die erste ersetzen.
            requestAnimationFrame(() => input.value === shown && input.select())
          }}
          onChange={(e) => {
            setText(e.target.value)
            accept(e.target.value)
          }}
          onBlur={(e) => {
            accept(e.target.value)
            onEmpty?.(false)
            setText(null)
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        {unit && <span className="einheit">{unit}</span>}
        {extra && <div className="zusatz">{extra}</div>}
      </div>
    </div>
  )
}

/** Einsatz mit ½, 2× und Max. available ist das Guthaben, das für diesen Einsatz noch frei ist. */
export function StakeField({ value, onChange, available, disabled, label = 'Einsatz' }: { value: number; onChange: (v: number) => void; available: number; disabled?: boolean; label?: string }) {
  const change = (v: number): void => onChange(clamp(v, LIMITS.minStake, LIMITS.maxStake))
  return (
    <DecimalField
      label={label}
      value={value}
      onChange={change}
      min={LIMITS.minStake}
      max={LIMITS.maxStake}
      unit={BRAND.coinCode}
      disabled={disabled}
      extra={
        <>
          <button type="button" disabled={disabled} onClick={() => change(Math.floor(value / 2))} aria-label="Einsatz halbieren">½</button>
          <button type="button" disabled={disabled} onClick={() => change(value * 2)} aria-label="Einsatz verdoppeln">2×</button>
          <button type="button" disabled={disabled} onClick={() => change(available)} aria-label="Höchster möglicher Einsatz">Max</button>
        </>
      }
    />
  )
}

export function Segmented<T extends string | number>({ label, options, value, onChange, disabled, hideLabel }: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
  hideLabel?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const move = (step: number): void => {
    const i = options.findIndex((o) => o.value === value)
    const next = options[(i + step + options.length) % options.length]!
    onChange(next.value)
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus())
  }
  return (
    <div className="feld">
      {!hideLabel && <span className="titel">{label}</span>}
      <div
        className="segmente"
        role="radiogroup"
        aria-label={label}
        ref={box}
        onKeyDown={(e) => {
          if (disabled) return
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1) }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
        }}
      >
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} disabled={disabled} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Slider({ label, value, min, max, step = 1, onChange, disabled, hint }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; disabled?: boolean; hint?: ReactNode }) {
  const id = useId()
  const fill = ((value - min) / (max - min)) * 100
  return (
    <div className="feld">
      <label htmlFor={id}>
        <span>{label}</span>
        <span className="num">{hint}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} style={{ '--fuellung': `${fill}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  )
}

export function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className="schalter" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span>
        <span style={{ fontWeight: 550 }}>{label}</span>
        {description && <span className="leise klein" style={{ display: 'block' }}>{description}</span>}
      </span>
      <span className="bahn" aria-hidden="true" />
    </button>
  )
}

/** Dialog, der am Handy von unten kommt. Esc und Tippen daneben schließen ihn. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    if (!dialog.open) dialog.showModal()
    countSheet(1)
    return () => {
      dialog.close()
      countSheet(-1)
      // React hat den Dialog schon entfernt, der Browser gibt den Fokus deshalb nicht selbst zurück
      if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="blatt"
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="blatt-kopf">
        <h2 id={id}>{title}</h2>
        <button type="button" className="symbolknopf" onClick={onClose} aria-label="Schließen"><Icon name="close" /></button>
      </div>
      <div className="blatt-inhalt">{children}</div>
      <Toasts inSheet />
    </dialog>
  )
}

/** Zählt die Anzeige weich zum neuen Wert */
export function useCountUp(value: number, ms = 420): number {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (start === value) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || value < start) {
      from.current = value
      setShown(value)
      return
    }
    const begin = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - begin) / ms)
      const current = Math.round(start + (value - start) * (1 - (1 - t) ** 3))
      from.current = current
      setShown(current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, ms])
  return shown
}
