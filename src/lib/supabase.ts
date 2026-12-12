import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase environment variables are not configured')
}

let rememberSession = localStorage.getItem('gapspace_remember') !== 'false'
const authStorage = {
  getItem(key: string) {
    const preferred = rememberSession ? localStorage : sessionStorage
    return preferred.getItem(key)
  },
  setItem(key: string, value: string) {
    const preferred = rememberSession ? localStorage : sessionStorage
    const fallback = rememberSession ? sessionStorage : localStorage
    preferred.setItem(key, value)
    fallback.removeItem(key)
  },
  removeItem(key: string) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

export function setRememberSession(remember: boolean) {
  rememberSession = remember
  localStorage.setItem('gapspace_remember', String(remember))
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { storage: authStorage },
})
