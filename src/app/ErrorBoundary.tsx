import { Component, type ReactNode } from 'react'

/** Fängt Anzeigefehler ab, damit nie nur ein leerer Bildschirm bleibt. Gespeichertes ist davon nicht betroffen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <div className="leer" role="alert">
        <h3>Diese Ansicht ist abgestürzt</h3>
        <p>Guthaben und Runden sind gespeichert. Nach dem Neuladen geht es dort weiter.</p>
        <button type="button" className="knopf akzent" onClick={() => location.reload()}>Neu laden</button>
        <a className="knopf" href="#/">Zur Lobby</a>
      </div>
    )
  }
}
