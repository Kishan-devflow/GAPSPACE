import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('GapSpace root element is missing')

const root = createRoot(rootElement)
const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

if (!supabaseConfigured) {
  root.render(
    <main className="not-found" role="alert">
      <section className="auth-card">
        <span className="page-kicker">SETUP REQUIRED</span>
        <h1>GapSpace is not connected</h1>
        <p>This deployment is missing its Supabase configuration.</p>
        <p>In Vercel, add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to the Production environment, then create a new deployment.</p>
      </section>
    </main>,
  )
} else {
  void import('./App.tsx').then(({ default: App }) => {
    const queryClient = new QueryClient()
    root.render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      </StrictMode>,
    )
  })
}
