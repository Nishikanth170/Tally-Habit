/**
 * Sign in / sign up / magic link / forgot password.
 * Routing belongs to main.js: this view talks to Supabase Auth and lets
 * onAuthStateChange move the user on.
 */
import { h } from '../lib/dom.js'
import { supabase } from '../lib/supabase.js'
import { createSocialButtons, friendlyAuthMessage } from '../components/social-auth.js'

const FRIENDLY_ERRORS = [
  [/invalid login credentials/i, 'That email and password don’t match. Check them and try again.'],
  [/email not confirmed/i, 'Confirm your email first — we sent you a link when you signed up.'],
  [/user already registered|already been registered/i, 'An account with this email already exists. Sign in instead.'],
  [/password should be at least/i, 'Use at least 8 characters for your password.'],
  [/unable to validate email|invalid email/i, 'That email address doesn’t look right.'],
  [/email rate limit|too many requests|rate limit/i, 'Too many attempts. Wait a minute and try again.'],
  [/failed to fetch|networkerror|load failed/i, 'We could not reach the server. Check your connection and try again.'],
  [/signups not allowed|email provider.*disabled/i, 'Email sign-in is turned off for this project. Ask the owner to enable it.'],
]

function friendly(message) {
  const text = String(message || '')
  for (const [pattern, copy] of FRIENDLY_ERRORS) if (pattern.test(text)) return copy
  return friendlyAuthMessage(text)
}

const COPY = {
  signin: {
    title: 'Welcome back',
    lead: 'Sign in to stamp today.',
    submit: 'Sign in',
    busy: 'Signing in…',
    switchText: 'New here?',
    switchAction: 'Create an account',
  },
  signup: {
    title: 'Start a ledger',
    lead: 'One account, your habits, nobody else’s.',
    submit: 'Create account',
    busy: 'Creating account…',
    switchText: 'Already have an account?',
    switchAction: 'Sign in',
  },
  forgot: {
    title: 'Reset your password',
    lead: 'We’ll email you a link to choose a new one.',
    submit: 'Send reset link',
    busy: 'Sending…',
    switchText: '',
    switchAction: '',
  },
}

export function mountAuth(root, { initialMode = 'signin' } = {}) {
  let mode = initialMode
  let busy = false

  const formRegion = h('div', { class: 'auth-form-region' })
  const noticeRegion = h('div', { class: 'auth-notice', role: 'status', 'aria-live': 'polite' })
  const socialError = h('p', { class: 'field-error', role: 'alert' })

  const social = createSocialButtons({
    label: 'Continue',
    onError: (message) => {
      socialError.textContent = message
    },
  })

  const shell = h(
    'main',
    { class: 'auth' },
    h(
      'section',
      { class: 'auth-panel', 'aria-labelledby': 'auth-title' },
      h(
        'header',
        { class: 'auth-head' },
        h(
          'a',
          { class: 'wordmark', href: '/' },
          'Tally',
          h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.'),
        ),
        h('h1', { class: 'auth-title', id: 'auth-title' }, COPY[mode].title),
        h('p', { class: 'auth-lead' }, COPY[mode].lead),
      ),
      noticeRegion,
      h(
        'div',
        { class: 'social-block' },
        social.el,
        socialError,
        h('div', { class: 'or-rule', role: 'presentation' }, h('span', {}, 'or use email')),
      ),
      formRegion,
      h(
        'footer',
        { class: 'auth-foot' },
        h('p', {}, 'Your habits are private. Row Level Security keeps every account to its own rows.'),
      ),
    ),
    h(
      'aside',
      { class: 'auth-aside', 'aria-hidden': 'true' },
      h('p', { class: 'aside-quote' }, '“A small mark, made again tomorrow.”'),
      h('p', { class: 'aside-meta' }, '49 squares in a grid. One day at a time.'),
    ),
  )

  root.append(shell)
  render()

  function setNotice(text, tone = 'info') {
    noticeRegion.replaceChildren()
    if (!text) return
    noticeRegion.append(h('p', { class: `notice notice--${tone}` }, text))
  }

  function setMode(next) {
    mode = next
    setNotice(null)
    socialError.textContent = ''
    shell.querySelector('.auth-title').textContent = COPY[mode].title
    shell.querySelector('.auth-lead').textContent = COPY[mode].lead
    shell.querySelector('.social-block').hidden = mode === 'forgot'
    render()
  }

  function render() {
    formRegion.replaceChildren(buildForm())
    const first = formRegion.querySelector('input')
    if (first && document.activeElement !== document.body) first.focus({ preventScroll: true })
  }

  function buildForm() {
    const copy = COPY[mode]
    const errorBox = h('p', { class: 'field-error', id: 'auth-error', role: 'alert' })

    const email = h('input', {
      type: 'email',
      id: 'email',
      name: 'email',
      class: 'input',
      autocomplete: 'email',
      required: true,
      inputmode: 'email',
      placeholder: 'you@example.com',
      'aria-describedby': 'auth-error',
    })

    const password = h('input', {
      type: 'password',
      id: 'password',
      name: 'password',
      class: 'input',
      autocomplete: mode === 'signup' ? 'new-password' : 'current-password',
      required: mode !== 'forgot',
      minlength: 8,
      placeholder: mode === 'signup' ? 'At least 8 characters' : 'Your password',
      'aria-describedby': 'auth-error',
    })

    const submit = h(
      'button',
      { type: 'submit', class: 'btn btn-primary btn-block' },
      busy ? copy.busy : copy.submit,
    )
    submit.disabled = busy

    const form = h(
      'form',
      { class: 'auth-form', novalidate: true, onsubmit: handleSubmit },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'email' }, 'Email'), email),
      mode === 'forgot'
        ? null
        : h(
            'div',
            { class: 'field' },
            h(
              'div',
              { class: 'label-row' },
              h('label', { class: 'label', for: 'password' }, 'Password'),
              mode === 'signin'
                ? h(
                    'button',
                    { type: 'button', class: 'link-btn', onclick: () => setMode('forgot') },
                    'Forgot password?',
                  )
                : null,
            ),
            password,
          ),
      errorBox,
      submit,
    )

    if (mode !== 'forgot') {
      form.append(
        h(
          'div',
          { class: 'auth-alt' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-outline btn-block',
              onclick: () => sendMagicLink(email, errorBox),
            },
            'Email me a magic link',
          ),
        ),
      )
    }

    if (copy.switchAction) {
      form.append(
        h(
          'p',
          { class: 'auth-switch' },
          `${copy.switchText} `,
          h(
            'a',
            { class: 'link-btn', href: mode === 'signin' ? '/signup' : '/login' },
            copy.switchAction,
          ),
        ),
      )
    }

    if (mode === 'forgot') {
      form.append(
        h(
          'p',
          { class: 'auth-switch' },
          h('button', { type: 'button', class: 'link-btn', onclick: () => setMode('signin') }, 'Back to sign in'),
        ),
      )
    }

    form.errorBox = errorBox
    return form
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const email = form.querySelector('#email').value.trim()
    const passwordField = form.querySelector('#password')
    const errorBox = form.errorBox
    errorBox.textContent = ''

    if (!supabase) {
      errorBox.textContent =
        'No Supabase project is configured yet. Add your keys to .env, restart the dev server, then sign in.'
      return
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorBox.textContent = 'Enter a valid email address.'
      form.querySelector('#email').setAttribute('aria-invalid', 'true')
      form.querySelector('#email').focus()
      return
    }
    form.querySelector('#email').removeAttribute('aria-invalid')

    if (mode !== 'forgot' && (!passwordField || passwordField.value.length < 8)) {
      errorBox.textContent = 'Your password needs at least 8 characters.'
      passwordField?.setAttribute('aria-invalid', 'true')
      passwordField?.focus()
      return
    }

    setBusy(true)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: passwordField.value,
        })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: passwordField.value,
          options: { emailRedirectTo: `${window.location.origin}/today` },
        })
        if (error) throw error
        if (!data.session) {
          // Switch first: setMode clears the notice region.
          setMode('signin')
          setNotice('Check your inbox — confirm your email address, then sign in.', 'success')
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/?recovery=1`,
        })
        if (error) throw error
        setNotice('If that address has an account, a reset link is on its way.', 'success')
      }
    } catch (error) {
      errorBox.textContent = friendly(error?.message)
    } finally {
      setBusy(false)
    }
  }

  async function sendMagicLink(emailField, errorBox) {
    const email = emailField.value.trim()
    errorBox.textContent = ''
    if (!supabase) {
      errorBox.textContent = 'No Supabase project is configured yet. Add your keys to .env first.'
      return
    }
    if (!email) {
      errorBox.textContent = 'Enter your email first, then ask for a link.'
      emailField.focus()
      return
    }
    setBusy(true)
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/today` },
      })
      if (error) throw error
      setNotice('Link sent. Open it on this device to sign in.', 'success')
    } catch (error) {
      errorBox.textContent = friendly(error?.message)
    } finally {
      setBusy(false)
    }
  }

  function setBusy(next) {
    busy = next
    const submit = formRegion.querySelector('button[type="submit"]')
    if (submit) {
      submit.disabled = busy
      submit.textContent = busy ? COPY[mode].busy : COPY[mode].submit
      submit.setAttribute('aria-busy', String(busy))
    }
    formRegion.querySelectorAll('button, input').forEach((el) => {
      if (el !== submit) el.disabled = busy
    })
  }

  return () => shell.remove()
}
