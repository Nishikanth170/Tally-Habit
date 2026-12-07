/** Google and Apple sign-in, plus the email route, shared by landing and login. */
import { h } from '../lib/dom.js'
import { supabase } from '../lib/supabase.js'

const GLYPHS = {
  google:
    'M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z',
  apple:
    'M16.37 1.43c0 1.14-.44 2.24-1.16 3.03-.77.83-2.03 1.47-3.07 1.38-.13-1.1.41-2.28 1.12-3.03.79-.85 2.14-1.45 3.11-1.38ZM20.94 17.1c-.55 1.27-.81 1.84-1.52 2.96-.99 1.56-2.39 3.5-4.12 3.51-1.54.02-1.94-1-4.03-.99-2.09.01-2.53 1.01-4.07.99-1.73-.02-3.05-1.77-4.04-3.33-2.77-4.36-3.06-9.48-1.35-12.2 1.21-1.93 3.13-3.06 4.93-3.06 1.84 0 3 1.01 4.52 1.01 1.48 0 2.38-1.01 4.51-1.01 1.61 0 3.31.88 4.52 2.39-3.97 2.17-3.33 7.84.65 9.73Z',
}

function providerGlyph(provider) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('width', '18')
  svg.setAttribute('height', '18')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', GLYPHS[provider])
  path.setAttribute('fill', 'currentColor')
  svg.append(path)
  return svg
}

const FRIENDLY = [
  [/provider is not enabled|unsupported provider/i, 'That sign-in option is not enabled for this project yet. Use email, or enable it in Supabase.'],
  [/access_denied|cancel/i, 'Sign-in was cancelled.'],
  [/redirect.*not.*allowed|invalid redirect/i, 'That sign-in could not return to this site — check the redirect URLs in Supabase.'],
]

export function friendlyAuthMessage(message) {
  const text = String(message || '')
  for (const [pattern, copy] of FRIENDLY) if (pattern.test(text)) return copy
  return text || 'Something went wrong. Please try again.'
}

/**
 * @param {{ redirectTo?: string, onError?: (message: string) => void }} options
 */
export function createSocialButtons({ redirectTo, onError, label = 'Continue' } = {}) {
  let busy = false

  const make = (provider, text) =>
    h(
      'button',
      {
        type: 'button',
        class: `btn btn-social btn-social--${provider}`,
        onclick: () => signIn(provider),
      },
      providerGlyph(provider),
      h('span', {}, `${label} with ${text}`),
    )

  const google = make('google', 'Google')
  const apple = make('apple', 'Apple')

  function setBusy(next, active) {
    busy = next
    for (const button of [google, apple]) {
      button.disabled = next
      button.setAttribute('aria-busy', String(next && button === active))
    }
  }

  async function signIn(provider) {
    if (busy) return
    if (!supabase) {
      onError?.(
        'No Supabase project is configured yet. Add your keys to .env, restart the dev server, and try again.',
      )
      return
    }
    setBusy(true, provider === 'google' ? google : apple)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectTo || `${window.location.origin}/today`,
          ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
        },
      })
      // On success the browser navigates away; only failures land here.
      if (error) throw error
    } catch (error) {
      onError?.(friendlyAuthMessage(error?.message))
      setBusy(false)
    }
  }

  return {
    el: h('div', { class: 'social-auth' }, google, apple),
    google,
    apple,
  }
}
