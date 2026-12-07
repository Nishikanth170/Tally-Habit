/**
 * Appearance: theme, accent colour and motion. Stored per browser in
 * localStorage and applied to <html> as attributes plus a few custom properties,
 * so every token in the stylesheet follows along.
 */

const KEY = 'tally:appearance'

export const THEMES = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
]

/**
 * Each accent has a light-theme ink (dark, for white surfaces) and a dark-theme
 * ink (pale, for the near-black surfaces).
 */
export const ACCENTS = [
  { id: 'emerald', label: 'Emerald', light: '#16694f', dark: '#6fd8a8' },
  { id: 'indigo', label: 'Indigo', light: '#2f3fbf', dark: '#9aa8ff' },
  { id: 'plum', label: 'Plum', light: '#7a2f6a', dark: '#e6a2d6' },
  { id: 'rose', label: 'Rose', light: '#9d2449', dark: '#f7a8c4' },
  { id: 'olive', label: 'Olive', light: '#4b5a1c', dark: '#c3d78a' },
  { id: 'ink', label: 'Ink', light: '#243036', dark: '#b9cdd6' },
]

const DEFAULTS = { theme: 'system', accent: 'emerald', motion: 'system' }

let state = { ...DEFAULTS }
let media = null
const listeners = new Set()

function read() {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}
  } catch {
    return {}
  }
}

function write() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* private mode: the choice lasts for this tab */
  }
}

export function getAppearance() {
  return { ...state }
}

export function subscribeAppearance(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function notify() {
  for (const fn of [...listeners]) fn(getAppearance())
}

function resolvedDark() {
  if (state.theme === 'dark') return true
  if (state.theme === 'light') return false
  return Boolean(media?.matches)
}

export function applyAppearance() {
  const root = document.documentElement

  if (state.theme === 'system') delete root.dataset.theme
  else root.dataset.theme = state.theme

  const accent = ACCENTS.find((entry) => entry.id === state.accent)
  if (!accent || accent.id === DEFAULTS.accent) {
    root.style.removeProperty('--accent')
    root.style.removeProperty('--accent-ink')
    root.style.removeProperty('--accent-soft')
  } else {
    const dark = resolvedDark()
    root.style.setProperty('--accent', dark ? accent.dark : accent.light)
    root.style.setProperty('--accent-ink', dark ? '#0b100d' : '#ffffff')
    root.style.setProperty('--accent-soft', 'color-mix(in srgb, var(--accent) 16%, var(--paper))')
  }

  if (state.motion === 'on') root.dataset.motion = 'force'
  else delete root.dataset.motion
}

export function setAppearance(patch) {
  state = { ...state, ...patch }
  write()
  applyAppearance()
  notify()
}

export function resetAppearance() {
  setAppearance({ ...DEFAULTS })
}

/** Call once, before the first render, so the page never flashes the wrong theme. */
export function initAppearance() {
  media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null
  state = { ...DEFAULTS, ...read() }

  // `?motion=1` is the one-off way to see the animation on a machine that asks
  // for reduced motion; it becomes a saved choice.
  try {
    if (new URLSearchParams(window.location.search).get('motion') === '1') state.motion = 'on'
  } catch {
    /* no URLSearchParams? nothing to read */
  }

  write()
  applyAppearance()

  if (media?.addEventListener) {
    media.addEventListener('change', () => {
      // Only the accent depends on the resolved theme; CSS handles the rest.
      if (state.theme === 'system') applyAppearance()
    })
  }
}
