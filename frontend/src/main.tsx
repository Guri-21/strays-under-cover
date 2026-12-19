import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Amplify } from 'aws-amplify'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/hind/400.css'
import '@fontsource/hind/500.css'
import '@fontsource/hind/600.css'
import './styles.css'
import './strays.css'
import App from './App.tsx'
import { AuthProvider } from './auth'
import { config } from './config'

// Amplify is used for Cognito sign-in and automatic token refresh only. There is no Amplify backend.
if (config.userPoolId && config.userPoolClientId) {
  Amplify.configure({
    Auth: { Cognito: { userPoolId: config.userPoolId, userPoolClientId: config.userPoolClientId } },
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
