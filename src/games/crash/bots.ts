import { randomSourceInt } from './random.ts'

export interface Bot {
  name: string
  stake: number
  /** Geplanter Ausstieg in Hundertsteln */
  exit: number
}

const NAMES = [
  'Bartwin', 'Seifi', 'Koteletta', 'Stoppelhopser', 'Klingelore', 'Schnauzi', 'Pomadix', 'Schaumkrone', 'Kammilla', 'Lockenwickel', 'Föhnix', 'Scheitelchen',
  'Wirbelwilli', 'Tonikum', 'Glatzkopf 3000', 'Zwirbel', 'Moustachio', 'Strähnchen', 'Borstel', 'Handtuchheld', 'Rasurbo', 'Nackenhaar', 'Fassonia', 'Spitzenschnitt',
  'Puderquaste', 'Alaunstein', 'Stylinski', 'Undercutter', 'Ponyhof', 'Bürstenbinder',
]
const STAKES = [100, 200, 500, 1_000, 1_500, 2_500, 5_000, 10_000, 25_000, 100_000]

/** 8 bis 20 erfundene Mitspieler. Einsatz und Ausstieg stehen vor dem Start fest und beeinflussen nichts. */
export function createBots(): Bot[] {
  const names = [...NAMES]
  return Array.from({ length: 8 + randomSourceInt(13) }, () => {
    const name = names.splice(randomSourceInt(names.length), 1)[0]!
    const stake = STAKES[Math.min(randomSourceInt(STAKES.length), randomSourceInt(STAKES.length))]!
    // Meist vorsichtig, selten mutig
    const exit = Math.min(5_000, 105 + Math.floor(12_000 / (1 + randomSourceInt(120))))
    return { name, stake, exit }
  }).sort((a, b) => b.stake - a.stake)
}
