import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { markIosApp, watchInstall } from './lib/install'
import { registerServiceWorker } from './lib/push'
import { watchTheme } from './lib/theme'
import { Root } from './Root.tsx'

watchTheme()
markIosApp()
watchInstall()
registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
