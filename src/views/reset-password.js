/**
 * Shown after the user opens a password-recovery link. Supabase hands us a
 * session, so updateUser() can set the new password directly.
 */
import { h } from '../lib/dom.js'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast.js'

export function mountResetPassword(root, { onDone, onCancel }) {
  let busy = false

  const errorBox = h('p', { class: 'field-error', role: 'alert', id: 'reset-error' })

  const password = h('input', {
    type: 'password',
    id: 'new-password',
    class: 'input',
    autocomplete: 'new-password',
    required: true,
    minlength: 8,
    placeholder: 'At least 8 characters',
    'aria-describedby': 'reset-error reset-hint',
  })

  const confirm = h('input', {
    type: 'password',
    id: 'confirm-password',
    class: 'input',
    autocomplete: 'new-password',
    required: true,
    minlength: 8,
    placeholder: 'Same password again',
    'aria-describedby': 'reset-error',
  })

  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Save new password')

  const form = h(
    'form',
    { class: 'auth-form', novalidate: true, onsubmit: handleSubmit },
    h('div', { class: 'field' }, h('label', { class: 'label', for: 'new-password' }, 'New password'), password),
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'label', for: 'confirm-password' }, 'Confirm password'),
      confirm,
    ),
    h('p', { class: 'hint', id: 'reset-hint' }, 'At least 8 characters. A passphrase you can remember beats a puzzle you cannot.'),
    errorBox,
    submit,
  )

  const shell = h(
    'main',
    { class: 'auth' },
    h(
      'section',
      { class: 'auth-panel', 'aria-labelledby': 'reset-title' },
      h(
        'header',
        { class: 'auth-head' },
        h('p', { class: 'wordmark' }, 'Tally', h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.')),
        h('h1', { class: 'auth-title', id: 'reset-title' }, 'Choose a new password'),
        h('p', { class: 'auth-lead' }, 'Your recovery link is active. Set a password and carry on.'),
      ),
      form,
      h(
        'footer',
        { class: 'auth-foot' },
        h(
          'button',
          { type: 'button', class: 'link-btn', onclick: () => onCancel() },
          'Not you? Sign out',
        ),
      ),
    ),
  )

  root.append(shell)
  password.focus({ preventScroll: true })

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    errorBox.textContent = ''

    if (password.value.length < 8) {
      errorBox.textContent = 'Use at least 8 characters.'
      password.setAttribute('aria-invalid', 'true')
      password.focus()
      return
    }
    if (password.value !== confirm.value) {
      errorBox.textContent = 'Those two passwords are different.'
      confirm.setAttribute('aria-invalid', 'true')
      confirm.focus()
      return
    }

    busy = true
    submit.disabled = true
    submit.textContent = 'Saving…'
    try {
      const { error } = await supabase.auth.updateUser({ password: password.value })
      if (error) throw error
      toast('Password updated. You are signed in.')
      onDone()
    } catch (error) {
      errorBox.textContent = /same|different|weak|leaked/i.test(error?.message || '')
        ? 'That password was rejected. Try a longer, less common one.'
        : error?.message || 'Could not update your password. Try the link again.'
      busy = false
      submit.disabled = false
      submit.textContent = 'Save new password'
    }
  }

  return () => shell.remove()
}
