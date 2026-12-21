import { create } from 'zustand'
import { registerSW } from 'virtual:pwa-register'

interface PwaState {
  /** Alle Dateien liegen auf dem Gerät */
  offlineReady: boolean
  updateReady: boolean
  supported: boolean
}
export const usePwa = create<PwaState>(() => ({ offlineReady: false, updateReady: false, supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator }))

let update: ((reload?: boolean) => Promise<void>) | null = null

export function startPwa(onFirstReady: () => void): void {
  if (!usePwa.getState().supported) return
  update = registerSW({
    onNeedRefresh: () => usePwa.setState({ updateReady: true }),
    onOfflineReady: () => {
      usePwa.setState({ offlineReady: true })
      onFirstReady()
    },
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
  void navigator.serviceWorker.ready.then(() => usePwa.setState({ offlineReady: true }))
}

export const applyUpdate = (): void => void update?.(true)

/** Bittet um dauerhaften Speicher, damit iOS Spielstände nicht aufräumt */
export async function requestPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  return (await navigator.storage.persisted()) || navigator.storage.persist()
}

export const isInstalled = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export const isIos = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
