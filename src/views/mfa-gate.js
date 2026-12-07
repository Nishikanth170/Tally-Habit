/**
 * Sign-in gate for accounts with an authenticator app. Shown before the shell
 * when Supabase reports nextLevel aal2 but the session is still aal1.
 */
import { h } from '../lib/dom.js'
import { friendlyMfaError, listTotpFactors, verifyTotp } from '../lib/mfa.js'

export function mountMfaGate(root, { onVerified, onSignOut }) {
  const errorLine = h('p', { class: 'field-error', role: 'alert' })
  let busy = false
  let factorId = null

  const input = h('input', {
    class: 'input code-input',
    id: 'gate-code',
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'one-time-code',
    maxlength: 6,
    pattern: '[0-9]*',
    placeholder: '000000',
    'aria-label': 'Six-digit code from your authenticator app',
    required: true,
  })

  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Unlock')

  const form = h(
    'form',
    {
      class: 'auth-form',
      onsubmit: async (event) => {
        event.preventDefault()
        if (busy) return
        const code = input.value.replace(/\D/g, '')
        if (code.length !== 6) {
          errorLine.textContent = 'Enter the six digits from your authenticator app.'
          return
        }
        busy = true
        submit.disabled = true
        submit.textContent = 'Checking…'
        try {
          if (!factorId) throw new Error('No authenticator is set up for this account.')
          await verifyTotp({ factorId, code })
          errorLine.textContent = ''
          onVerified?.()
        } catch (error) {
          errorLine.textContent = friendlyMfaError(error)
          busy = false
          submit.disabled = false
          submit.textContent = 'Unlock'
          input.select()
        }
      },
    },
    h('label', { class: 'label', for: 'gate-code' }, 'Six-digit code'),
    input,
    submit,
  )

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 6)
  })

  const el = h(
    'main',
    { class: 'auth' },
    h(
      'section',
      { class: 'auth-panel', 'aria-labelledby': 'mfa-gate-title' },
      h(
        'header',
        { class: 'auth-head' },
        h('a', { class: 'wordmark', href: '/' }, 'Tally', h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.')),
        h('h1', { class: 'auth-title', id: 'mfa-gate-title' }, 'One more step'),
        h('p', { class: 'auth-lead' }, 'Enter the current code from your authenticator app.'),
      ),
      errorLine,
      form,
      h(
        'footer',
        { class: 'auth-foot' },
        h('p', {}, 'Lost the app? Sign out and ask the account owner to remove the factor in Supabase.'),
        h('button', { type: 'button', class: 'link-btn', onclick: () => onSignOut?.() }, 'Sign out'),
      ),
    ),
  )

  root.append(el)
  input.focus()

  ;(async () => {
    try {
      const factors = await listTotpFactors()
      factorId = factors.find((factor) => factor.status === 'verified')?.id ?? null
      if (!factorId) errorLine.textContent = 'This account has no verified authenticator. Sign out and sign in again.'
    } catch (error) {
      errorLine.textContent = friendlyMfaError(error)
    }
  })()

  return () => el.remove()
}
