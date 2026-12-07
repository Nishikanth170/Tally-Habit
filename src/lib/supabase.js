import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * True when both environment variables are present. The UI shows a setup
 * notice instead of crashing when this is false.
 */
export const isConfigured = Boolean(url && anonKey)

export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // The default implicit flow keeps password-recovery links usable on a
        // different device, which PKCE would refuse.
        detectSessionInUrl: true,
      },
      global: { headers: { 'x-application-name': 'tally' } },
    })
  : null
