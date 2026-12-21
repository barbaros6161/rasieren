import { useSyncExternalStore } from 'react'

const read = (): string => location.hash.replace(/^#/, '') || '/'
const subscribe = (cb: () => void): (() => void) => {
  addEventListener('hashchange', cb)
  return () => removeEventListener('hashchange', cb)
}

/** Aktueller Pfad ohne #, zum Beispiel /spiel/mines */
export const usePath = (): string => useSyncExternalStore(subscribe, read)

export function navigate(path: string, replace = false): void {
  if (replace) {
    history.replaceState(null, '', `#${path}`)
    dispatchEvent(new HashChangeEvent('hashchange'))
  } else location.hash = path
}

/** Liest ?a=b hinter dem Pfad */
export function pathParts(path: string): { name: string; query: URLSearchParams } {
  const [name = '/', query = ''] = path.split('?')
  return { name, query: new URLSearchParams(query) }
}
