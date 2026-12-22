import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx'

// The published site sits in a subfolder (github.io/FPV/): Vite's base tells the router where the app starts.
// A relative base means the app is served from the root.
const { BASE_URL } = import.meta.env;
const basename = BASE_URL.startsWith("/") && BASE_URL !== "/" ? BASE_URL : undefined;

// The address bar and the screen change in one commit. In a transition the router could show a written
// address later than the browser's Back already undid it, and the quiz kept a selection that the
// address bar no longer held.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={basename} useTransitions={false}>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
