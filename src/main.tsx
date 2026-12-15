import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes/router'
import { startAuth } from '@/services/authService'
import './index.css'

// Follows the session from the start (mock: the stored flag; supabase: the stored session or an email link)
startAuth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
