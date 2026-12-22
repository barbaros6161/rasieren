import { BRAND } from '../../config/brand.ts'
import { useEffect, useState } from 'react'
import { showError } from '../../app/store.ts'
import type { GameEngine } from '../../core/engine/types.ts'
import { formatAmount, formatMult, formatSigned } from '../../core/money/money.ts'
import { getRound, getSeed, replay } from '../../core/rounds/service.ts'
import type { Round, SeedPair } from '../../core/storage/db.ts'
import { describeOptions, describeState, type Line } from '../../games/describe.ts'
import { ENGINES } from '../../games/engines.ts'
import { GAME_BY_ID } from '../../games/registry.tsx'
import { Sheet } from '../../ui/controls.tsx'

const when = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'medium' })

export const Lines = ({ lines }: { lines: Line[] }) => (
  <dl className="angaben">
    {lines.map(([label, value], i) => <div key={i}><dt>{label}</dt><dd className="num">{value}</dd></div>)}
  </dl>
)

export function RoundSheet({ roundId, onClose }: { roundId: number; onClose: () => void }) {
  const [data, setData] = useState<{ round: Round; seed: SeedPair } | null | 'missing'>(null)
  useEffect(() => {
    void (async () => {
      const round = await getRound(roundId)
      const seed = round && (await getSeed(round.seedId))
      setData(round && seed ? { round, seed } : 'missing')
    })().catch(showError)
  }, [roundId])

  if (data === null) return null
  if (data === 'missing') return <Sheet title="Runde" onClose={onClose}><p>Diese Runde ist nicht mehr im Detail gespeichert.</p></Sheet>
  const { round, seed } = data
  const open = round.status === 'open'
  const net = (round.credited ?? round.payout) - round.stake
  const engine = ENGINES[round.gameId] as unknown as GameEngine<unknown, unknown, unknown>
  return (
    <Sheet title={GAME_BY_ID[round.gameId].name} onClose={onClose}>
      <Lines
        lines={[
          ['Runde', `Nr. ${round.id}`],
          ['Zeit', when.format(round.time)],
          ['Einsatz', `${formatAmount(round.stake)} ${BRAND.coinCode}`],
          ...(open ? [['Stand', 'Läuft noch'] as Line] : [
            ['Multiplikator', formatMult(round.multiplier)] as Line,
            ['Auszahlung', `${formatAmount(round.payout)} ${BRAND.coinCode}`] as Line,
            ...(round.credited === undefined ? [] : [['Gutgeschrieben bis zum Höchstguthaben', `${formatAmount(round.credited)} ${BRAND.coinCode}`] as Line]),
            ['Netto', `${formatSigned(net)} ${BRAND.coinCode}`] as Line,
          ]),
          ...describeOptions(round.gameId, round.options),
          // Bei offenen Runden würde die Neuberechnung verdeckte Felder verraten
          ...(open ? [] : describeState(round.gameId, replay(engine, round, seed).state)),
        ]}
      />
      {open ? (
        <a className="knopf akzent" href={`#/spiel/${round.gameId}`} onClick={onClose}>Runde fortsetzen</a>
      ) : (
        <a className="knopf" href={`#/fairness?runde=${round.id}`} onClick={onClose}>Runde prüfen</a>
      )}
    </Sheet>
  )
}
