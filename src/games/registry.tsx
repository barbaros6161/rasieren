import { lazy, type ComponentType } from 'react'
import type { GameId } from '../core/engine/types.ts'
import * as baccarat from './baccarat/about.tsx'
import * as blackjack from './blackjack/about.tsx'
import * as coins from './coins/about.tsx'
import * as crash from './crash/about.tsx'
import * as dice from './dice/about.tsx'
import * as hilo from './hilo/about.tsx'
import * as keno from './keno/about.tsx'
import * as limbo from './limbo/about.tsx'
import * as mines from './mines/about.tsx'
import * as overflow from './overflow/about.tsx'
import * as parcours from './parcours/about.tsx'
import * as penalty from './penalty/about.tsx'
import * as plinko from './plinko/about.tsx'
import * as roulette from './roulette/about.tsx'
import * as rps from './rps/about.tsx'
import * as garden from './slot-nachtgarten/about.tsx'
import * as sea from './slot-tiefsee/about.tsx'
import * as forge from './slot-vulkanschmiede/about.tsx'
import * as tower from './tower/about.tsx'
import * as wheel from './wheel/about.tsx'

export interface GameMeta {
  id: GameId
  name: string
  kind: 'original' | 'slot'
  /** Anzeige laut Spec 3, mit Prozentzeichen */
  rtp: string
  /** Rechnerischer RTP in Prozent für den Vergleich in der Statistik */
  rtpValue: number
  tagline: string
  /** Weitere Suchbegriffe */
  search: string
  /** Grundton der Kachel */
  tint: string
  Art: ComponentType
  Rules: ComponentType
  View: ComponentType
}

export const GAMES: GameMeta[] = [
  { id: 'dice', name: 'Dice', kind: 'original', rtp: '98,99–99,00 %', rtpValue: 99, tagline: 'Chance wählen, Zahl ziehen.', search: 'würfel zahl', tint: '#1c3a4a', ...dice, View: lazy(() => import('./dice/View.tsx')) },
  { id: 'limbo', name: 'Limbo', kind: 'original', rtp: '98,98–99,00 %', rtpValue: 99, tagline: 'Ziel setzen und darüber landen.', search: 'multiplikator ziel', tint: '#2a3350', ...limbo, View: lazy(() => import('./limbo/View.tsx')) },
  { id: 'mines', name: 'Mines', kind: 'original', rtp: '98,28–99,00 %', rtpValue: 98.9, tagline: 'Kristalle finden, rostige Klingen meiden.', search: 'minen felder leiter', tint: '#1b3f45', ...mines, View: lazy(() => import('./mines/View.tsx')) },
  { id: 'plinko', name: 'Plinko', kind: 'original', rtp: '98,80–99,00 %', rtpValue: 98.9, tagline: 'Kugeln durch die Stifte fallen lassen.', search: 'kugel stifte', tint: '#33304f', ...plinko, View: lazy(() => import('./plinko/View.tsx')) },
  { id: 'keno', name: 'Keno', kind: 'original', rtp: '98,01–99,00 %', rtpValue: 98.8, tagline: 'Bis zu zehn Zahlen, zehn Treffer möglich.', search: 'zahlen lotto', tint: '#24414f', ...keno, View: lazy(() => import('./keno/View.tsx')) },
  { id: 'gluecksrad', name: 'Glücksrad', kind: 'original', rtp: '99,00 %', rtpValue: 99, tagline: 'Drehen und auf das Segment hoffen.', search: 'wheel drehen rad', tint: '#40364f', ...wheel, View: lazy(() => import('./wheel/View.tsx')) },
  { id: 'muenzwurf', name: 'Münzwurf', kind: 'original', rtp: '98,30–99,00 %', rtpValue: 98.8, tagline: 'Klinge oder Griff, mit bis zu zehn Münzen.', search: 'coinflip münze klinge griff', tint: '#4a3f28', ...coins, View: lazy(() => import('./coins/View.tsx')) },
  { id: 'turm', name: 'Turm', kind: 'original', rtp: '98,67–99,00 %', rtpValue: 98.9, tagline: 'Etage für Etage nach oben.', search: 'tower etagen leiter', tint: '#263a5a', ...tower, View: lazy(() => import('./tower/View.tsx')) },
  { id: 'crash', name: 'Crash', kind: 'original', rtp: '98,98–99,00 %', rtpValue: 99, tagline: 'Rechtzeitig aussteigen, bevor es abbricht.', search: 'kurve live bots', tint: '#4b2c33', ...crash, View: lazy(() => import('./crash/View.tsx')) },
  { id: 'schere-stein-papier', name: 'Schere, Stein, Papier', kind: 'original', rtp: '99,00 %', rtpValue: 99, tagline: 'Jeder Sieg verdoppelt.', search: 'hand rps leiter', tint: '#1f4a44', ...rps, View: lazy(() => import('./rps/View.tsx')) },
  { id: 'elfmeter', name: 'Elfmeter', kind: 'original', rtp: '98,40–99,00 %', rtpValue: 98.8, tagline: 'Acht Schüsse, fünf Zonen, ein Torwart.', search: 'fußball tor penalty leiter', tint: '#234a2f', ...penalty, View: lazy(() => import('./penalty/View.tsx')) },
  { id: 'ueberlauf', name: 'Überlauf', kind: 'original', rtp: '98,45–99,00 %', rtpValue: 98.8, tagline: 'Schaum einfüllen, bis die Schale voll ist.', search: 'schaum schale leiter', tint: '#2b4a5c', ...overflow, View: lazy(() => import('./overflow/View.tsx')) },
  { id: 'parcours', name: 'Parcours', kind: 'original', rtp: '98,40–99,00 %', rtpValue: 98.8, tagline: 'Pinsel läuft über brüchige Plattformen.', search: 'pinsel plattform leiter', tint: '#4a3a24', ...parcours, View: lazy(() => import('./parcours/View.tsx')) },
  { id: 'hoeher-tiefer', name: 'Höher oder Tiefer', kind: 'original', rtp: '98,32–99,00 %', rtpValue: 98.8, tagline: 'Wie fällt die nächste Karte?', search: 'hilo karten leiter', tint: '#3d2f52', ...hilo, View: lazy(() => import('./hilo/View.tsx')) },
  { id: 'blackjack', name: 'Blackjack', kind: 'original', rtp: '99,5 % bei Basisstrategie', rtpValue: 99.5, tagline: 'Näher an 21 als der Dealer.', search: 'karten 21 tisch', tint: '#1d4637', ...blackjack, View: lazy(() => import('./blackjack/View.tsx')) },
  { id: 'roulette', name: 'Roulette', kind: 'original', rtp: '97,30 %', rtpValue: 97.3, tagline: 'Europäisches Rad mit einer Null.', search: 'rot schwarz kugel tisch', tint: '#4d2a2a', ...roulette, View: lazy(() => import('./roulette/View.tsx')) },
  { id: 'baccarat', name: 'Baccarat', kind: 'original', rtp: '98,94 / 98,76 / 95,16 %', rtpValue: 98.8, tagline: 'Spieler, Bank oder Unentschieden.', search: 'karten punto banco tisch', tint: '#46302b', ...baccarat, View: lazy(() => import('./baccarat/View.tsx')) },
  { id: 'nachtgarten', name: 'Nachtgarten', kind: 'slot', rtp: '95,82 %', rtpValue: 95.82, tagline: 'Ruhig: viele kleine Gewinne im Mondlicht.', search: 'slot ruhig obst garten', tint: '#17382c', ...garden, View: lazy(() => import('./slot-nachtgarten/View.tsx')) },
  { id: 'tiefsee', name: 'Tiefsee', kind: 'slot', rtp: '96,16 %', rtpValue: 96.16, tagline: 'Mittel: Perlen als Wild und Freispiele.', search: 'slot mittel meer taucher', tint: '#0d3f49', ...sea, View: lazy(() => import('./slot-tiefsee/View.tsx')) },
  { id: 'vulkanschmiede', name: 'Vulkanschmiede', kind: 'slot', rtp: '95,98 %', rtpValue: 95.98, tagline: 'Extrem: Lawinen und steigende Multiplikatoren.', search: 'slot extrem feuer lava', tint: '#4a1d12', ...forge, View: lazy(() => import('./slot-vulkanschmiede/View.tsx')) },
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((g) => [g.id, g])) as Record<GameId, GameMeta>
