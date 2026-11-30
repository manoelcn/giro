import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { InternationalizationProvider } from '@astryxdesign/core/i18n'
import ptBR from '@astryxdesign/core/locales/pt-BR.generated.js'
import { Theme } from '@astryxdesign/core/theme'

import { defaultThemeSlug, themes } from './astryx-themes'
import './index.css'
import App from './App.tsx'

const tableFilterPlaceholderOverride = {
  '@astryx.tableFiltering.filterByColumn': '{header}',
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <InternationalizationProvider
      locale="pt-BR"
      messages={{ 'pt-BR': ptBR }}
      overrides={{
        en: tableFilterPlaceholderOverride,
        'pt-BR': tableFilterPlaceholderOverride,
      }}
    >
      <Theme theme={themes[defaultThemeSlug]}>
        <App />
      </Theme>
    </InternationalizationProvider>
  </StrictMode>,
)
