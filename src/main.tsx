import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import { requestPersistence, startPwa } from './app/pwa.ts'
import { toast } from './app/store.ts'
import 'virtual:farben.css'
import './styles/global.css'
import './styles/pages.css'
import './games/shared/shared.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startPwa(() => toast('Offline bereit. Ab jetzt läuft alles ohne Internet.', 'win'))
void requestPersistence()
