import { BRAND } from '../../config/brand.ts'
import type { LadderStatus } from '../../core/engine/types.ts'
import { LEVEL_LABEL, LEVELS, type Level } from '../../core/engine/levels.ts'
import { formatAmount, formatMult, payoutFor } from '../../core/money/money.ts'
import { Segmented } from '../../ui/controls.tsx'
import type { MainButton } from './GameFrame.tsx'
import type { GameSession } from './useGame.ts'

/** Hauptknopf eines Leiterspiels: Setzen, danach Auszahlen */
export function ladderMain<O, A>(game: GameSession<O, A, { status: LadderStatus; mult: number }>, cashout: A, waiting: string): MainButton {
  const { view, status, roundStake } = game
  const running = view !== null && view.status === 'open' && (status === 'open' || status === 'busy')
  if (!running) return { label: status === 'busy' ? 'Läuft …' : 'Setzen', kind: 'bet', disabled: status !== 'idle', onPress: () => void game.bet() }
  if (view.mult === 0) return { label: waiting, kind: 'quiet', disabled: true, onPress: () => undefined }
  return {
    label: `Auszahlen ${formatAmount(payoutFor(roundStake, view.mult))} ${BRAND.coinCode}`,
    sub: formatMult(view.mult),
    kind: 'cash',
    disabled: status !== 'open',
    onPress: () => void game.act(cashout),
  }
}

export function LevelPicker<T extends Level>({ value, onChange, disabled, label = 'Stufe', levels = LEVELS as readonly T[] }: { value: T; onChange: (l: T) => void; disabled?: boolean; label?: string; levels?: readonly T[] }) {
  return <Segmented label={label} value={value} onChange={onChange} disabled={disabled} options={levels.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} />
}

/** Zeigt aktuellen und nächsten Multiplikator über der Spielfläche */
export function LadderHud({ mult, nextMult, note }: { mult: number; nextMult: number | null; note?: string }) {
  return (
    <p className="leiter-hud num">
      <span><small>Jetzt</small><b>{mult === 0 ? '–' : formatMult(mult)}</b></span>
      {note && <span className="leiter-notiz">{note}</span>}
      <span><small>Als Nächstes</small><b>{nextMult === null ? 'Ziel' : formatMult(nextMult)}</b></span>
    </p>
  )
}

/** Kopfzeile in der Form der Leiteranzeige, für Ergebnis oder Vorauswahl. Verdeckt nichts auf der Spielfläche. */
export function Summary({ left, right, tone = '' }: { left: [string, string]; right: [string, string]; tone?: string }) {
  return (
    <p className="leiter-hud num">
      <span><small>{left[0]}</small><b className={tone}>{left[1]}</b></span>
      <span><small>{right[0]}</small><b className={tone === 'gewinn' ? tone : ''}>{right[1]}</b></span>
    </p>
  )
}
