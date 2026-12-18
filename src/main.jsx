import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import AuthGate from './components/AuthGate.jsx'
import AgreementSignPage from './components/agreement/AgreementSignPage.jsx'
import '@fontsource-variable/inter/wght.css'
import './index.css'
import './revenue-chart-fix.css'

// /agree/<token> is the client's public signing page: no login.
const agreeToken = window.location.pathname.match(/^\/agree\/([A-Za-z0-9_-]{20,})\/?$/)?.[1]

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {agreeToken ? (
      <AgreementSignPage token={agreeToken} />
    ) : (
      <AuthGate>
        <App />
      </AuthGate>
    )}
  </React.StrictMode>
)
