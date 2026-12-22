import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/metropolis/400.css'
import '@fontsource/metropolis/500.css'
import '@fontsource/metropolis/700.css'
import './styles/global.scss'
import App from './App.tsx'
import { checkSession } from './auth/authStore.ts'
import { loadSettings } from './settings/settingsStore.ts'

void checkSession()
// Without them the shop still works, in euros.
loadSettings().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
