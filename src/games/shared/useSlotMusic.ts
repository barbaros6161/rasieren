import { useEffect } from 'react'
import { setMusic, type MusicTheme } from '../../core/audio/audio.ts'

/** Hintergrundschleife, solange der Slot geöffnet ist */
export function useSlotMusic(theme: MusicTheme): void {
  useEffect(() => {
    setMusic(theme)
    return () => setMusic(null)
  }, [theme])
}
