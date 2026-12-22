import { BRAND } from '../../config/brand.ts'
import { useMemo, useState } from 'react'
import { play } from '../../core/audio/audio.ts'
import { formatAmount, formatMult } from '../../core/money/money.ts'
import { GameFrame } from '../shared/GameFrame.tsx'
import { BigWin, Reels } from '../shared/Reels.tsx'
import { useGame } from '../shared/useGame.ts'
import { useSlotMusic } from '../shared/useSlotMusic.ts'
import { S1_LINES, S1_SYMBOLS } from './config.ts'
import { gardenEngine, type GardenState, type SlotOptions } from './engine.ts'
import { GARDEN_SYMBOLS } from './symbols.tsx'
import './garden.css'

/** Startbild ohne Gewinn */
const IDLE = [6, 0, 3, 1, 5, 2, 3, 4, 6]

export default function View() {
  useSlotMusic('nachtgarten')
  const [stopped, setStopped] = useState(3)
  const game = useGame<SlotOptions, GardenState, never, GardenState>(gardenEngine, {
    bigWins: true,
    defaults: {},
    async present(_view, clock) {
      setStopped(0)
      for (let reel = 1; reel <= 3; reel++) {
        await clock.wait(reel === 1 ? 620 : 330, 45)
        setStopped(reel)
        if (!clock.turbo || reel === 3) play('reel')
      }
      await clock.wait(180, 20)
    },
  })
  const { view, last } = game
  const showWins = stopped === 3 && view !== null && view.wins.length > 0
  const hits = useMemo(() => new Set(showWins ? view.wins.flatMap((w) => S1_LINES[w.line]!.slice(0, w.count).map((row, reel) => reel * 3 + row)) : []), [showWins, view])

  return (
    <GameFrame
      id="nachtgarten"
      locked={game.status !== 'idle' || game.auto.running}
      stake={{ value: game.stake, onChange: game.setStake }}
      main={{ label: 'Drehen', kind: 'bet', disabled: game.status !== 'idle', onPress: () => void game.bet() }}
      auto={game.auto}
      recent={game.recent}
      onSkip={game.skip}
      stage={
        <div className="automat garten">
          <div className="automat-kopf"><span>5 Linien</span><span className="leise">bis 500×</span></div>
          <Reels grid={view?.grid ?? IDLE} symbols={GARDEN_SYMBOLS} names={S1_SYMBOLS} stopped={stopped} hits={hits} lines={showWins ? view.wins.map((w) => S1_LINES[w.line]!.slice(0, w.count)) : []} />
          <p className="automat-fuss num">
            {last && last.payout > 0 ? (
              <span className={last.outcome === 'win' ? 'gewinn' : ''}>{last.outcome === 'win' ? '+' : ''}{formatAmount(last.payout)} {BRAND.coinCode} · {formatMult(last.mult)}</span>
            ) : (
              <span className="leise">{last ? 'Kein Gewinn' : game.status === 'busy' ? ' ' : 'Drei gleiche auf einer Linie gewinnen'}</span>
            )}
          </p>
          <BigWin result={last} onClose={game.skip} />
        </div>
      }
    />
  )
}
