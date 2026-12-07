/** Settings panel: set up, confirm and remove an authenticator app. */
import { h } from '../lib/dom.js'
import { toast } from '../lib/toast.js'
import { openConfirm } from './dialog.js'
import {
  enrollTotp,
  friendlyMfaError,
  listTotpFactors,
  removeTotpFactor,
  verifyTotp,
} from '../lib/mfa.js'

export function createTotpPanel() {
  let factors = []
  let pending = null // { factorId, qrCode, secret }
  let busy = false

  const list = h('ul', { class: 'mfa-factors' })
  const region = h('div', { class: 'mfa-region' })
  const errorLine = h('p', { class: 'field-error', role: 'alert' })

  const el = h('div', { class: 'mfa-panel' }, list, region, errorLine)

  load()

  return { el, refresh: load }

  async function load() {
    try {
      factors = await listTotpFactors()
      errorLine.textContent = ''
    } catch (error) {
      factors = []
      errorLine.textContent = friendlyMfaError(error)
    }
    render()
  }

  function setError(message) {
    errorLine.textContent = message || ''
  }

  function render() {
    list.replaceChildren(...factors.map(renderFactor))
    region.replaceChildren(pending ? renderPending() : renderIdle())
  }

  function renderFactor(factor) {
    const verified = factor.status === 'verified'
    return h(
      'li',
      { class: 'mfa-factor' },
      h(
        'div',
        { class: 'mfa-factor-main' },
        h('span', { class: `mfa-dot${verified ? ' is-on' : ''}`, 'aria-hidden': 'true' }),
        h(
          'span',
          { class: 'mfa-factor-text' },
          h('span', { class: 'mfa-factor-name' }, factor.friendly_name || 'Authenticator app'),
          h(
            'span',
            { class: 'mfa-factor-meta' },
            verified
              ? `Added ${new Date(factor.created_at).toLocaleDateString()}`
              : 'Not verified — finish the setup or remove it',
          ),
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-quiet btn-sm',
          onclick: () => onRemove(factor),
        },
        'Remove',
      ),
    )
  }

  function renderIdle() {
    if (pending) return null
    if (factors.some((factor) => factor.status === 'verified')) {
      return h('p', { class: 'hint' }, 'A code from this app is asked for after your password.')
    }
    return h(
      'div',
      { class: 'mfa-steps' },
      h(
        'p',
        { class: 'hint' },
        'Use an authenticator app — Google Authenticator, 1Password, Authy — to add a 6-digit code after your password.',
      ),
      h(
        'button',
        { type: 'button', class: 'btn btn-primary', onclick: onEnroll },
        'Set up authenticator app',
      ),
    )
  }

  function renderPending() {
    const input = h('input', {
      class: 'input code-input',
      id: 'totp-code',
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'one-time-code',
      maxlength: 6,
      pattern: '[0-9]*',
      placeholder: '000000',
      'aria-label': 'Six-digit code from your authenticator app',
      required: true,
    })

    const verifyButton = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Verify and turn on')

    const form = h(
      'form',
      {
        class: 'mfa-verify',
        onsubmit: async (event) => {
          event.preventDefault()
          if (busy) return
          const code = input.value.replace(/\D/g, '')
          if (code.length !== 6) {
            setError('Enter the six digits shown in your authenticator app.')
            input.focus()
            return
          }
          busy = true
          verifyButton.disabled = true
          verifyButton.textContent = 'Checking…'
          try {
            await verifyTotp({ factorId: pending.factorId, code })
            pending = null
            setError('')
            toast('Two-factor authentication is on.')
            await load()
          } catch (error) {
            setError(friendlyMfaError(error))
            busy = false
            verifyButton.disabled = false
            verifyButton.textContent = 'Verify and turn on'
            input.select()
          }
        },
      },
      h('label', { class: 'label', for: 'totp-code' }, 'Six-digit code'),
      h('div', { class: 'mfa-verify-row' }, input, verifyButton),
    )

    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 6)
      if (input.value.length === 6 && !busy) form.requestSubmit()
    })

    const secretField = h('code', {}, formatSecret(pending.secret))

    return h(
      'div',
      { class: 'mfa-steps' },
      h('p', { class: 'mfa-step' }, h('strong', {}, '1.'), ' Scan this with your authenticator app.'),
      pending.qrCode
        ? h('img', {
            class: 'mfa-qr',
            src: pending.qrCode,
            alt: 'QR code to add Tally to your authenticator app',
            width: 160,
            height: 160,
          })
        : h('p', { class: 'hint' }, 'No QR code came back — enter the key below instead.'),
      h(
        'p',
        { class: 'mfa-step' },
        h('strong', {}, '2.'),
        ' If scanning fails, type this key in:',
        h(
          'span',
          { class: 'mfa-secret' },
          secretField,
          h(
            'button',
            {
              type: 'button',
              class: 'link-btn',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(pending.secret)
                  toast('Key copied.')
                } catch {
                  toast('Could not copy. Select the key and copy it.', { tone: 'error' })
                }
              },
            },
            'Copy',
          ),
        ),
      ),
      h('p', { class: 'mfa-step' }, h('strong', {}, '3.'), ' Enter the 6-digit code it shows:'),
      form,
      h(
        'div',
        { class: 'mfa-actions' },
        h('button', { type: 'button', class: 'btn btn-quiet btn-sm', onclick: cancelEnroll }, 'Cancel'),
      ),
    )
  }

  async function onEnroll() {
    if (busy) return
    busy = true
    setError('')
    try {
      pending = await enrollTotp()
      render()
      el.querySelector('#totp-code')?.focus()
    } catch (error) {
      setError(friendlyMfaError(error))
    } finally {
      busy = false
    }
  }

  async function cancelEnroll() {
    const factorId = pending?.factorId
    pending = null
    setError('')
    if (factorId) {
      // Drop the half-finished factor so the next attempt starts clean.
      try {
        await removeTotpFactor(factorId)
      } catch {
        /* it stays unverified; enrolling again clears it */
      }
    }
    await load()
  }

  async function onRemove(factor) {
    const ok = await openConfirm({
      title: 'Remove this authenticator?',
      body: h(
        'p',
        {},
        'You will be able to sign in with just your password again. You can add a new authenticator afterwards.',
      ),
      confirmLabel: 'Remove',
    })
    if (!ok) return

    try {
      await removeTotpFactor(factor.id)
      setError('')
      toast('Authenticator removed.')
      await load()
    } catch (error) {
      setError(friendlyMfaError(error))
    }
  }
}

/** Groups the base32 key the way authenticator apps display it. */
function formatSecret(secret) {
  return String(secret || '')
    .replace(/\s+/g, '')
    .replace(/(.{4})/g, '$1 ')
    .trim()
}
