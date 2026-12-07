/** Shared form fields for adding and editing a habit. */
import { h } from '../lib/dom.js'
import { DEFAULT_TARGET_DAYS, WEEKDAY_LABELS } from '../lib/dates.js'

export const PRESET_COLORS = [
  '#6366f1',
  '#0f766e',
  '#b45309',
  '#be123c',
  '#7c3aed',
  '#0e7490',
  '#4d7c0f',
  '#c2410c',
]

export function createColorField({ value = PRESET_COLORS[0], idPrefix = 'color' } = {}) {
  let current = value

  const native = h('input', {
    type: 'color',
    class: 'color-native',
    id: `${idPrefix}-native`,
    'aria-label': 'Custom habit colour',
  })
  native.value = current

  const swatches = PRESET_COLORS.map((color) =>
    h('button', {
      type: 'button',
      class: 'swatch',
      style: { '--swatch': color },
      'aria-label': `Use colour ${color}`,
      'aria-pressed': 'false',
      dataset: { color },
      onclick: () => set(color),
    }),
  )

  function paint() {
    for (const swatch of swatches) {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.color.toLowerCase() === current.toLowerCase()))
    }
    native.value = current
    wrap.style.setProperty('--chosen', current)
  }

  function set(color) {
    current = color
    paint()
  }

  native.addEventListener('input', () => set(native.value))

  const wrap = h(
    'div',
    { class: 'color-field' },
    h('div', { class: 'swatches', role: 'group', 'aria-label': 'Habit colour' }, ...swatches),
    h('div', { class: 'color-custom' }, h('label', { class: 'label-tiny', for: `${idPrefix}-native` }, 'Custom'), native),
  )

  paint()
  return { el: wrap, get: () => current, set }
}

export function createWeekdayField({ value = DEFAULT_TARGET_DAYS, legend = 'Days' } = {}) {
  const selected = new Set((value || []).map(Number))

  const inputs = WEEKDAY_LABELS.map((label, index) => {
    const day = index + 1
    const input = h('input', { type: 'checkbox', class: 'day-input', value: String(day) })
    input.checked = selected.has(day)
    input.addEventListener('change', () => {
      if (input.checked) selected.add(day)
      else selected.delete(day)
    })
    return h('label', { class: 'day-chip' }, input, h('span', {}, label))
  })

  const el = h(
    'fieldset',
    { class: 'fieldset' },
    h('legend', { class: 'label' }, legend),
    h('div', { class: 'day-chips' }, ...inputs),
  )

  return {
    el,
    get: () => [...selected].sort((a, b) => a - b),
    isValid: () => selected.size > 0,
  }
}
