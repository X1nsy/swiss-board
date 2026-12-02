import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { applyTheme } from './theme'
import { useBoard } from './store'

applyTheme(useBoard.getState().settings.theme)

if (import.meta.env.DEV) {
  ;(window as unknown as { __board: typeof useBoard }).__board = useBoard
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
