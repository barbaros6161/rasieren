import { create } from 'zustand'
import { registerSW } from 'virtual:pwa-register'

interface PwaState {
  /** Alle Dateien liegen auf dem Gerät */
  offlineReady: boolean
  updateReady: boolean
  supported: boolean
}
export const usePwa = create<PwaState>(() => ({ offlineReady: false, updateReady: false, supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator }))

/** Erst wenn der Offline-Speicher diese Seite wirklich bedient, stimmt „Offline bereit“ auch ohne Neuladen */
const controlled = (): Promise<void> =>
  new Promise((resolve) => {
    if (navigator.serviceWorker.controller) return resolve()
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
    // Nach erzwungenem Neuladen übernimmt er erst beim nächsten Start, gefüllt ist er trotzdem
    setTimeout(resolve, 5000)
  })

/** WebKit holt Schriften in der ersten Sitzung am Offline-Speicher vorbei, deshalb müssen alle Schnitte vorher da sein */
const loadFonts = (): Promise<unknown> => Promise.allSettled([...document.fonts].map((font) => font.load()))
const complete = (): Promise<unknown> => Promise.all([controlled(), loadFonts()])

let update: ((reload?: boolean) => Promise<void>) | null = null

export function startPwa(onFirstReady: () => void): void {
  if (!usePwa.getState().supported) return
  update = registerSW({
    onNeedRefresh: () => usePwa.setState({ updateReady: true }),
    onOfflineReady: () => void complete().then(onFirstReady),
    onRegisteredSW: (_url, registration) => {
      if (!registration) return
      const check = (): void => {
        if (document.visibilityState === 'visible' && navigator.onLine) void registration.update().catch(() => undefined)
      }
      document.addEventListener('visibilitychange', check)
      setInterval(check, 60 * 60 * 1000)
    },
  })
  // Das Ereignis kommt nur einmal, der Status soll aber immer stimmen
  void navigator.serviceWorker.ready.then(complete).then(() => usePwa.setState({ offlineReady: true }))
}

/** Aktiviert die neue Version. Normalerweise lädt die Seite dann von selbst neu, sonst wird nachgeholfen. */
export function applyUpdate(): void {
  void update?.(true)
  setTimeout(() => location.reload(), 2500)
}

/** Bittet um dauerhaften Speicher, damit iOS Spielstände nicht aufräumt */
export async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  return (await navigator.storage.persisted()) || navigator.storage.persist()
}

export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export const isIos = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
