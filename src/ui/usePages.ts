import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Lädt eine lange Liste seitenweise. Eine langsame ältere Abfrage überschreibt nie eine neuere,
 * und schnelles Tippen hängt keine Seite doppelt an.
 * `load` bestimmt den Inhalt (Filter, Profil), eine Änderung an `refresh` lädt die erste Seite still neu.
 */
export function usePages<T extends { id?: number }>(load: (before?: number) => Promise<T[]>, size: number, refresh: unknown, onError: (error: unknown) => void) {
  const [state, setState] = useState<{ source: unknown; items: T[]; more: boolean } | null>(null)
  const run = useRef(0)
  const busy = useRef(false)
  const append = useCallback((page: T[]) => setState((s) => ({ source: load, items: s ? [...s.items, ...page] : page, more: page.length === size })), [load, size])

  useEffect(() => {
    const counter = run
    const mine = ++counter.current
    busy.current = false
    load().then((page) => counter.current === mine && setState({ source: load, items: page, more: page.length === size }), onError)
    return () => {
      counter.current++
    }
  }, [load, size, refresh, onError])

  const loadMore = (): void => {
    const last = state?.items.at(-1)
    if (busy.current || !last) return
    busy.current = true
    const mine = run.current
    load(last.id)
      .then((page) => run.current === mine && append(page), onError)
      .finally(() => {
        if (run.current === mine) busy.current = false
      })
  }
  // Bis die neue Auswahl geladen ist, gilt die alte Liste nicht mehr
  const current = state?.source === load ? state : null
  return { items: current?.items ?? null, more: current?.more ?? false, loadMore }
}
