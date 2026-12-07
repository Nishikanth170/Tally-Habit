/** Settings: appearance, account, reminders and the way out. */
import { h } from '../lib/dom.js'
import { supabase } from '../lib/supabase.js'
import { toast } from '../lib/toast.js'
import { formatTimeLabel } from '../lib/reminders.js'
import {
  notificationPermission,
  notificationsSupported,
  requestNotificationPermission,
} from '../lib/reminders.js'
import { formatWeekdayList } from '../lib/dates.js'
import { createTotpPanel } from '../components/totp-panel.js'
import {
  ACCENTS,
  THEMES,
  getAppearance,
  resetAppearance,
  setAppearance,
  subscribeAppearance,
} from '../lib/appearance.js'

export function mountSettings(root, { session, store, onSignOut }) {
  const email = session?.user?.email || 'Signed in'

  const totp = createTotpPanel()
  const permissionLine = h('p', { class: 'settings-value' })
  const reminderList = h('ul', { class: 'settings-list' })
  const motionHint = h('p', { class: 'hint' })

  const enableButton = h(
    'button',
    { type: 'button', class: 'btn btn-outline btn-sm', onclick: enableNotifications },
    'Turn on notifications',
  )

  // --- appearance controls -------------------------------------------------
  const saved = getAppearance()
  const themeInputs = new Map()
  const accentButtons = new Map()

  const themeControl = h(
    'div',
    { class: 'segmented', role: 'radiogroup', 'aria-label': 'Theme' },
    ...THEMES.map((theme) => {
      const input = h('input', {
        type: 'radio',
        name: 'appearance-theme',
        value: theme.id,
        checked: saved.theme === theme.id,
        onchange: () => setAppearance({ theme: theme.id }),
      })
      themeInputs.set(theme.id, input)
      return h('label', { class: 'segmented-option' }, input, theme.label)
    }),
  )

  const accentGroup = h(
    'div',
    { class: 'swatches', role: 'group', 'aria-label': 'Accent colour' },
    ...ACCENTS.map((accent) => {
      const button = h('button', {
        type: 'button',
        class: 'swatch swatch-accent',
        title: accent.label,
        'aria-label': accent.label,
        'aria-pressed': String(saved.accent === accent.id),
        style: { '--swatch': `linear-gradient(135deg, ${accent.light} 50%, ${accent.dark} 50%)` },
        onclick: () => setAppearance({ accent: accent.id }),
      })
      accentButtons.set(accent.id, button)
      return button
    }),
  )

  const motionInput = h('input', {
    type: 'checkbox',
    class: 'switch-input',
    id: 'appearance-motion',
    checked: saved.motion === 'on',
    onchange: (event) => setAppearance({ motion: event.target.checked ? 'on' : 'system' }),
  })

  const el = h(
    'main',
    { class: 'page' },
    h('header', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Settings')),
    h(
      'section',
      { class: 'settings-block', 'aria-labelledby': 'appearance-title' },
      h('h2', { class: 'settings-title', id: 'appearance-title' }, 'Appearance'),
      h(
        'p',
        { class: 'hint' },
        'Saved in this browser. Your habits are unaffected — this only changes how Tally looks on this device.',
      ),
      h('div', { class: 'appearance-row' }, h('span', { class: 'appearance-label' }, 'Theme'), themeControl),
      h('div', { class: 'appearance-row' }, h('span', { class: 'appearance-label' }, 'Accent'), accentGroup),
      h(
        'div',
        { class: 'appearance-row' },
        h('span', { class: 'appearance-label' }, 'Motion'),
        h('label', { class: 'switch', for: 'appearance-motion' }, motionInput, h('span', {}, 'Play animations')),
      ),
      motionHint,
      h(
        'div',
        { class: 'appearance-row' },
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet btn-sm appearance-reset', onclick: resetAppearance },
          'Reset appearance',
        ),
      ),
    ),
    h(
      'section',
      { class: 'settings-block', 'aria-labelledby': 'account-title' },
      h('h2', { class: 'settings-title', id: 'account-title' }, 'Account'),
      h('p', { class: 'settings-value' }, email),
      h('p', { class: 'hint' }, 'Your habits are private to this account. Row Level Security enforces it in the database.'),
    ),
    h(
      'section',
      { class: 'settings-block', 'aria-labelledby': 'security-title' },
      h('h2', { class: 'settings-title', id: 'security-title' }, 'Two-factor authentication'),
      totp.el,
    ),
    h(
      'section',
      { class: 'settings-block', 'aria-labelledby': 'reminders-title' },
      h('h2', { class: 'settings-title', id: 'reminders-title' }, 'Reminders'),
      h(
        'p',
        { class: 'hint' },
        'A reminder appears as a browser notification when its time passes and the habit is not stamped yet. It only fires while a Tally tab is open in the browser.',
      ),
      permissionLine,
      h('div', { class: 'settings-actions' }, enableButton),
      reminderList,
    ),
    h(
      'section',
      { class: 'settings-block', 'aria-labelledby': 'session-title' },
      h('h2', { class: 'settings-title', id: 'session-title' }, 'Session'),
      h('button', { type: 'button', class: 'btn btn-quiet', onclick: signOut }, 'Sign out'),
    ),
  )

  root.append(el)
  const unsubscribeStore = store.subscribe(render)
  const unsubscribeAppearance = subscribeAppearance(syncAppearance)
  syncAppearance()
  render()

  return () => {
    unsubscribeStore()
    unsubscribeAppearance()
    el.remove()
  }

  function syncAppearance() {
    const next = getAppearance()
    for (const [id, input] of themeInputs) input.checked = next.theme === id
    for (const [id, button] of accentButtons) button.setAttribute('aria-pressed', String(next.accent === id))
    motionInput.checked = next.motion === 'on'

    const systemReduces =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    motionHint.textContent =
      next.motion === 'on'
        ? 'Animations are on, even though this system asks for reduced motion.'
        : systemReduces
          ? 'This system asks for reduced motion, so the scroll reveals and heatmap build stay off. Turn animations on to see them.'
          : 'Animations follow your system setting.'
  }

  function render() {
    renderPermission()
    const habits = store.activeHabits().filter((habit) => habit.reminder_enabled && habit.reminder_time)
    reminderList.replaceChildren(
      ...(habits.length
        ? habits.map((habit) =>
            h(
              'li',
              { class: 'settings-reminder', style: { '--habit-color': habit.color } },
              h('span', { class: 'settings-reminder-dot', 'aria-hidden': 'true' }),
              h('span', { class: 'settings-reminder-name' }, habit.name),
              h('span', { class: 'settings-reminder-meta' }, `${formatTimeLabel(habit.reminder_time)} · ${formatWeekdayList(habit.target_days)}`),
            ),
          )
        : [h('li', { class: 'hint' }, 'No reminders set. Open a habit, choose Edit, and pick a time.')]),
    )
  }

  function renderPermission() {
    const permission = notificationPermission()
    const copy = {
      granted: 'Notifications are allowed in this browser.',
      denied: 'Notifications are blocked in this browser. Allow them in the site settings, then reload.',
      default: 'Notifications are not enabled yet.',
      unsupported: 'This browser does not support desktop notifications.',
    }
    permissionLine.textContent = copy[permission] || copy.default
    enableButton.hidden = permission === 'granted' || !notificationsSupported()
  }

  async function enableNotifications() {
    const result = await requestNotificationPermission()
    renderPermission()
    if (result === 'granted') {
      toast('Notifications enabled.')
      try {
        new Notification('Tally', { body: 'This is what a habit reminder looks like.' })
      } catch {
        /* Some browsers require a service worker; the permission is what matters. */
      }
    } else if (result === 'denied') {
      toast('Notifications were blocked. You can allow them in the browser’s site settings.', {
        tone: 'error',
      })
    }
  }

  async function signOut() {
    if (onSignOut) {
      await onSignOut()
      return
    }
    const { error } = await supabase.auth.signOut()
    if (error) toast(error.message, { tone: 'error' })
  }
}
