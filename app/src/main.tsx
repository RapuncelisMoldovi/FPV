import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    // The address bar and the screen change in one commit. In a transition the router could show
    // a written address later than the browser's Back already undid it, and the quiz kept
    // a selection that the address bar no longer held.
    <BrowserRouter useTransitions={false}>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
