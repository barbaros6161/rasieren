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
const lost = (): void => useSeat.setState({ active: false })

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
      // Schließt sich das andere Fenster, übernimmt dieses von selbst
      void navigator.locks.request(LOCK, hold).catch(lost)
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
