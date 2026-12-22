import { BRAND } from '../../config/brand.ts'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { changeSettings, openTopUp, useApp, useBalance } from '../../app/store.ts'
import { LIMITS } from '../../config/limits.ts'
import type { GameId } from '../../core/engine/types.ts'
import { clamp, formatAmount, formatMult } from '../../core/money/money.ts'
import { DecimalField, Segmented, Sheet, StakeField } from '../../ui/controls.tsx'
import { Icon } from '../../ui/Icon.tsx'
import type { Step } from '../../core/autobet/autobet.ts'
import { GAME_BY_ID } from '../registry.tsx'
import { FairnessSheet } from './FairnessSheet.tsx'
import type { AutoState, PlayResult } from './useGame.ts'

export interface MainButton {
  label: ReactNode
  sub?: ReactNode
  /** bet: setzt Geld ein, cash: zahlt aus, quiet: wartet oder ist Nebensache */
  kind: 'bet' | 'cash' | 'quiet'
  onPress: () => void
  disabled?: boolean
}

interface FrameProps {
  id: GameId
  /** Spielfläche */
  stage: ReactNode
  /** Spieleigene Optionen */
  controls?: ReactNode
  /** Ohne Angabe zeigt der Rahmen kein Einsatzfeld (Spiele mit eigenen Wetten) */
  stake?: { value: number; onChange: (v: number) => void; /** Anderweitig gebundener Teil des Guthabens, zählt bei „Max“ nicht mit */ reserved?: number }
  /** Sperrt Einsatz und Umschalter, solange eine Runde läuft */
  locked: boolean
  main: MainButton
  /** Knöpfe direkt über dem Hauptknopf */
  secondary?: ReactNode
  auto?: AutoState
  /** Zusätzliche Vorauswahl im Auto-Modus */
  autoControls?: ReactNode
  /** Grund, warum Auto-Bet gerade nicht starten kann */
  autoBlocked?: string | null
  recent: PlayResult[]
  renderRecent?: (r: PlayResult) => ReactNode
  onSkip?: () => void
  /** Zifferntasten 1 bis 9 */
  onNumber?: (n: number) => void
  /** Gesamteinsatz, falls kein Einsatzfeld angezeigt wird */
  totalStake?: number
  /** Nur bei Spielen mit eigenen Wetten: Tasten A und D ändern alle Wetten um -50 oder +100 Prozent */
  onScale?: (percent: number) => void
  /** Zusätzlicher Bereich unter dem Hauptknopf */
  below?: ReactNode
}

const StepField = ({ label, value, onChange, disabled }: { label: string; value: Step; onChange: (s: Step) => void; disabled: boolean }) => (
  <div className="zeile">
    <Segmented
      label={label}
      disabled={disabled}
      value={value.mode}
      onChange={(mode) => onChange(mode === 'reset' ? { mode } : { mode, percent: 100 })}
      options={[{ value: 'reset', label: 'Zurücksetzen' }, { value: 'change', label: 'Ändern' }]}
    />
    {value.mode === 'change' && (
      <SignedPercent value={value.percent} disabled={disabled} onChange={(percent) => onChange({ mode: 'change', percent })} />
    )}
  </div>
)

function SignedPercent({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled: boolean }) {
  // Bei 0 bleibt die Richtung stehen, sonst würde aus „Senken um 05“ beim Tippen ein Erhöhen
  const [falling, setFalling] = useState(value < 0)
  const down = value === 0 ? falling : value < 0
  return (
    <DecimalField
      label={down ? 'Senken um' : 'Erhöhen um'}
      digits={0}
      min={0}
      max={down ? 99 : 1000}
      value={Math.abs(value)}
      disabled={disabled}
      unit="%"
      onChange={(v) => { setFalling(down); onChange(down ? -v || 0 : v) }}
      extra={<button type="button" disabled={disabled} aria-label="Zwischen Erhöhen und Senken wechseln" onClick={() => { setFalling(!down); onChange(clamp(-value || 0, -99, 1000)) }}>±</button>}
    />
  )
}

function AutoPanel({ auto }: { auto: AutoState }) {
  const c = auto.config
  const set = (change: Partial<typeof c>): void => auto.setConfig({ ...c, ...change })
  return (
    <div className="auto-liste">
      <Segmented
        label="Runden"
        disabled={auto.running}
        value={c.rounds === null ? 'endlos' : 'anzahl'}
        onChange={(v) => set({ rounds: v === 'endlos' ? null : 10 })}
        options={[{ value: 'anzahl', label: 'Anzahl' }, { value: 'endlos', label: 'Bis Stopp' }]}
      />
      {c.rounds !== null && (
        <DecimalField label="Anzahl der Runden" digits={0} min={1} max={LIMITS.maxAutoRounds} value={c.rounds} disabled={auto.running} onChange={(rounds) => set({ rounds })} />
      )}
      <StepField label="Einsatz nach Gewinn" value={c.onWin} disabled={auto.running} onChange={(onWin) => set({ onWin })} />
      <StepField label="Einsatz nach Verlust" value={c.onLoss} disabled={auto.running} onChange={(onLoss) => set({ onLoss })} />
      <div className="zeile">
        <DecimalField label="Stopp bei Gewinn" min={0} max={LIMITS.maxBalance} value={c.stopProfit ?? 0} disabled={auto.running} hint={c.stopProfit ? undefined : 'aus'} onChange={(v) => set({ stopProfit: v || null })} />
        <DecimalField label="Stopp bei Verlust" min={0} max={LIMITS.maxBalance} value={c.stopLoss ?? 0} disabled={auto.running} hint={c.stopLoss ? undefined : 'aus'} onChange={(v) => set({ stopLoss: v || null })} />
      </div>
    </div>
  )
}

const DOUBLE_TAP_MS = 350

/** Merkt sich, ob der Fokus per Tastatur gesetzt wurde. Nur dann gehört die Leertaste dem fokussierten Element. */
let keyboardFocus = false
if (typeof window !== 'undefined') {
  addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) keyboardFocus = true }, true)
  addEventListener('pointerdown', () => { keyboardFocus = false }, true)
}

export function GameFrame(p: FrameProps) {
  const meta = GAME_BY_ID[p.id]
  const balance = useBalance()
  const settings = useApp((s) => s.profile!.settings)
  const [sheet, setSheet] = useState<'info' | 'fair' | null>(null)
  const auto = p.auto
  const autoMode = auto?.mode === 'auto'
  const stake = p.totalStake ?? p.stake?.value ?? 0

  const starting = p.main.kind === 'bet' || autoMode
  const broke = starting && !auto?.running && !p.locked && stake > balance
  const main: MainButton = auto?.running
    ? { label: 'Serie stoppen', sub: `${auto.played} gespielt`, kind: 'quiet', onPress: auto.stop }
    : broke
      ? { label: 'Coins hinzufügen', sub: 'Dein Guthaben reicht nicht', kind: 'quiet', onPress: () => openTopUp(true) }
      : autoMode && p.main.kind !== 'cash'
        ? { label: 'Serie starten', kind: 'bet', disabled: p.locked || Boolean(p.autoBlocked), sub: p.autoBlocked ?? undefined, onPress: auto!.start }
        : p.main

  // Ändert der Knopf seine Bedeutung, gilt der zweite Tipp eines Doppeltipps noch der alten: Er zählt nicht
  const meaning = useRef({ kind: main.kind, since: -Infinity })
  useLayoutEffect(() => {
    if (meaning.current.kind !== main.kind) meaning.current = { kind: main.kind, since: performance.now() }
  }, [main.kind])
  const press = (): void => {
    if (performance.now() - meaning.current.since >= DOUBLE_TAP_MS) main.onPress()
  }

  const live = useRef({ main, press, p, stake, balance, settings, blocked: false })
  useLayoutEffect(() => {
    live.current = { main, press, p, stake, balance, settings, blocked: sheet !== null }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const l = live.current
      if (!l.settings.hotkeys || e.repeat || e.ctrlKey || e.metaKey || e.altKey || l.blocked || document.querySelector('dialog[open]')) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement && el.type !== 'range') return
      const key = e.key.toLowerCase()
      if (e.code === 'Space') {
        if (keyboardFocus && el instanceof HTMLElement && el !== document.body && el.matches('button, a, input, select, [tabindex]')) return
        e.preventDefault()
        if (el instanceof HTMLElement) el.blur()
        if (!l.main.disabled) l.press()
        else l.p.onSkip?.()
      } else if ((key === 'a' || key === 'd') && l.p.stake && !l.p.locked && !l.p.auto?.running) {
        l.p.stake.onChange(clamp(key === 'a' ? Math.floor(l.stake / 2) : l.stake * 2, LIMITS.minStake, LIMITS.maxStake))
      } else if ((key === 'a' || key === 'd') && l.p.onScale && !l.p.locked && !l.p.auto?.running) l.p.onScale(key === 'a' ? -50 : 100)
      else if (key === 't' && l.p.id !== 'crash') void changeSettings({ turbo: !l.settings.turbo })
      else if (key === 'm') void changeSettings({ sound: !l.settings.sound })
      else if (/^[1-9]$/.test(key)) l.p.onNumber?.(Number(key))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const fixed = p.locked || Boolean(auto?.running)
  return (
    <section className={`spiel spiel-${p.id}`} aria-label={meta.name}>
      <header className="spiel-kopf">
        <div>
          <h1>{meta.name}</h1>
          <p className="rtp num">RTP {meta.rtp}</p>
        </div>
        {p.id !== 'crash' && (
          <button type="button" className="symbolknopf" aria-pressed={settings.turbo} aria-label="Turbo" title="Turbo" onClick={() => void changeSettings({ turbo: !settings.turbo })}>
            <Icon name="turbo" filled={settings.turbo} />
          </button>
        )}
        <button type="button" className="symbolknopf" aria-pressed={settings.sound} aria-label="Ton" title="Ton" onClick={() => void changeSettings({ sound: !settings.sound })}>
          <Icon name={settings.sound ? 'sound' : 'mute'} />
        </button>
        <button type="button" className="symbolknopf" aria-label="Fairness" title="Fairness" onClick={() => setSheet('fair')}><Icon name="shield" /></button>
        <button type="button" className="symbolknopf" aria-label="Regeln und Auszahlungen" title="Regeln" onClick={() => setSheet('info')}><Icon name="info" /></button>
      </header>

      <div className="buehne" onClick={p.onSkip}>{p.stage}</div>

      <ol className="ergebnisse num" aria-label="Letzte Ergebnisse">
        {p.recent.map((r) => (
          <li key={r.id} className={r.outcome}>{p.renderRecent ? p.renderRecent(r) : formatMult(r.mult)}</li>
        ))}
      </ol>

      <div className="steuerung">
        {auto && (
          <Segmented hideLabel label="Spielweise" disabled={fixed} value={autoMode ? 'auto' : 'manual'} onChange={auto.setMode} options={[{ value: 'manual', label: 'Manuell' }, { value: 'auto', label: 'Auto' }]} />
        )}
        {p.stake && <StakeField value={p.stake.value} onChange={p.stake.onChange} available={balance - (p.stake.reserved ?? 0)} disabled={fixed} />}
        {p.controls}
        {autoMode && p.autoControls}
        {autoMode && <AutoPanel auto={auto!} />}
        {auto && (auto.running || (autoMode && auto.played > 0)) && (
          <p className="auto-stand num" role="status">
            <span className="leise">{auto.played} {auto.played === 1 ? 'Runde' : 'Runden'}</span>
            <b className={auto.net > 0 ? 'gewinn' : auto.net < 0 ? 'verlust' : ''}>{auto.net > 0 ? '+' : auto.net < 0 ? '−' : ''}{formatAmount(Math.abs(auto.net))} {BRAND.coinCode}</b>
          </p>
        )}
        <div className="haupt">
          {!auto?.running && p.secondary}
          <button type="button" className={`hauptknopf ${main.kind === 'cash' ? 'kasse' : main.kind === 'quiet' ? 'ruhig' : ''}`} disabled={main.disabled} onClick={press}>
            <span className="num">{main.label}</span>
            {main.sub && <small className="num">{main.sub}</small>}
          </button>
        </div>
        {p.below}
      </div>

      {sheet === 'info' && (
        <Sheet title={meta.name} onClose={() => setSheet(null)}>
          <p className="leise">{meta.tagline}</p>
          <p><b>RTP {meta.rtp}.</b> So viel der Einsätze kommt rechnerisch auf lange Sicht zurück. Einzelne Runden sind reiner Zufall.</p>
          <meta.Rules />
        </Sheet>
      )}
      {sheet === 'fair' && <FairnessSheet onClose={() => setSheet(null)} />}
    </section>
  )
}

/** Ergebnismarke über der Spielfläche. Teilverluste bleiben neutral. */
export function ResultBadge({ result }: { result: PlayResult | null }) {
  if (!result || result.payout === 0) return null
  const win = result.outcome === 'win'
  return (
    <div className="ergebnis-marke num" key={result.id}>
      <b className={win ? 'gewinn' : ''}>{formatMult(result.mult)}</b>
      <span className={win ? 'gewinn' : 'leise'}>{win ? '+' : ''}{formatAmount(result.payout)} {BRAND.coinCode}</span>
    </div>
  )
}
