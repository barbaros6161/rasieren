import { create } from 'zustand'

const LOCK = 'rasieren-aktives-fenster'

/** null: noch unklar, true: dieses Fenster spielt, false: ein anderes Fenster spielt */
const useSeat = create<{ active: boolean | null }>(() => ({ active: null }))
let started = false

const hold = (): Promise<void> => {
  useSeat.setState({ active: true })
  // Sperre halten, bis das Fenster geschlossen oder die Sperre übernommen wird
  return new Promise<void>(() => undefined)
}
/**
 * Ein anderes Fenster spielt. Schließt es sich, übernimmt dieses von selbst.
 * Der Zeitgeber ist nötig: Auch beim Schließen geht die Sperre verloren, und jede neue Anfrage scheitert
 * dann sofort. Ohne Pause würde daraus eine Endlosschleife, in WebKit hing so jedes Neuladen.
 */
const lost = (): void => {
  useSeat.setState({ active: false })
  setTimeout(() => void navigator.locks.request(LOCK, hold).catch(lost), 300)
}

function start(): void {
  if (started) return
  started = true
  // Ohne Web Locks (HTTP im WLAN) entfällt die Fenstersperre
  if (!navigator.locks) {
    useSeat.setState({ active: true })
    return
  }
  navigator.locks
    .request(LOCK, { ifAvailable: true }, (lock) => {
      if (lock) return hold()
      lost()
      return undefined
    })
    .catch(lost)
}

const takeOver = (): void => void navigator.locks.request(LOCK, { steal: true }, hold).catch(lost)

/** Sorgt dafür, dass immer nur ein Fenster spielt */
export function useSingleWindow(): { active: boolean | null; takeOver: () => void } {
  start()
  return { active: useSeat((s) => s.active), takeOver }
}
