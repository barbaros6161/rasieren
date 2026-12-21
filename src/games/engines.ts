import type { AnyEngine, GameId } from '../core/engine/types.ts'
import { baccaratEngine } from './baccarat/engine.ts'
import { blackjackEngine } from './blackjack/engine.ts'
import { coinsEngine } from './coins/engine.ts'
import { crashEngine } from './crash/engine.ts'
import { diceEngine } from './dice/engine.ts'
import { hiloEngine } from './hilo/engine.ts'
import { kenoEngine } from './keno/engine.ts'
import { limboEngine } from './limbo/engine.ts'
import { minesEngine } from './mines/engine.ts'
import { overflowEngine } from './overflow/engine.ts'
import { parcoursEngine } from './parcours/engine.ts'
import { penaltyEngine } from './penalty/engine.ts'
import { plinkoEngine } from './plinko/engine.ts'
import { rouletteEngine } from './roulette/engine.ts'
import { rpsEngine } from './rps/engine.ts'
import { gardenEngine } from './slot-nachtgarten/engine.ts'
import { seaEngine } from './slot-tiefsee/engine.ts'
import { forgeEngine } from './slot-vulkanschmiede/engine.ts'
import { towerEngine } from './tower/engine.ts'
import { wheelEngine } from './wheel/engine.ts'

const LIST = [
  diceEngine, limboEngine, minesEngine, plinkoEngine, kenoEngine, wheelEngine, coinsEngine, towerEngine, crashEngine, rpsEngine,
  penaltyEngine, overflowEngine, parcoursEngine, hiloEngine, blackjackEngine, rouletteEngine, baccaratEngine, gardenEngine, seaEngine, forgeEngine,
]

/** Alle Spiellogiken nach Kennung. Ändern sich Regeln, bleibt die alte Fassung hier zusätzlich erreichbar. */
export const ENGINES = Object.fromEntries(LIST.map((e) => [e.id, e])) as unknown as Record<GameId, AnyEngine>
