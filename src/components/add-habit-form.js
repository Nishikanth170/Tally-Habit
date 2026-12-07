import { h, icon } from '../lib/dom.js'
import { createColorField, createWeekdayField } from './fields.js'

export function createAddHabitForm({ onAdd }) {
  let open = false
  let busy = false

  const toggle = h('button', {
    type: 'button',
    class: 'btn btn-primary',
    'aria-expanded': 'false',
    'aria-controls': 'add-habit-form',
    dataset: { focusKey: 'add-toggle' },
  })
  toggle.append(icon('plus'), h('span', {}, 'New habit'))

  const nameInput = h('input', {
    class: 'input',
    type: 'text',
    id: 'habit-name',
    maxlength: 60,
    required: true,
    autocomplete: 'off',
    placeholder: 'Read 20 pages',
    'aria-describedby': 'habit-name-help name-error',
  })
  const nameHelp = h(
    'p',
    { class: 'hint', id: 'habit-name-help' },
    'Up to 60 characters. Name the action, not the outcome.',
  )
  const errorBox = h('p', { class: 'field-error', id: 'name-error', role: 'alert' })

  const colorField = createColorField({ value: '#6366f1', idPrefix: 'new-habit' })
  const dayField = createWeekdayField({ value: [1, 2, 3, 4, 5, 6, 7], legend: 'Days it counts' })

  const reminderToggle = h('input', { type: 'checkbox', class: 'switch-input', id: 'habit-reminder' })
  const reminderTime = h('input', {
    type: 'time',
    class: 'input input--time',
    id: 'habit-reminder-time',
    'aria-label': 'Reminder time',
  })
  reminderTime.value = '20:00'
  reminderTime.disabled = true
  reminderToggle.addEventListener('change', () => {
    reminderTime.disabled = !reminderToggle.checked
  })

  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'Add habit')

  const form = h(
    'form',
    { class: 'add-form', id: 'add-habit-form', hidden: true, novalidate: true, onsubmit: handleSubmit },
    h(
      'div',
      { class: 'field' },
      h('label', { class: 'label', for: 'habit-name' }, 'Habit name'),
      nameInput,
      nameHelp,
    ),
    colorField.el,
    dayField.el,
    h(
      'div',
      { class: 'reminder-field' },
      h(
        'label',
        { class: 'switch', for: 'habit-reminder' },
        reminderToggle,
        h('span', {}, 'Remind me'),
      ),
      reminderTime,
    ),
    errorBox,
    h(
      'div',
      { class: 'add-actions' },
      submit,
      h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => setOpen(false) }, 'Cancel'),
    ),
  )

  const wrap = h('section', { class: 'new-habit', 'aria-label': 'Add a habit' }, toggle, form)

  function setOpen(next) {
    open = next
    form.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    if (open) queueMicrotask(() => nameInput.focus({ preventScroll: true }))
    else {
      errorBox.textContent = ''
      nameInput.removeAttribute('aria-invalid')
    }
  }

  toggle.addEventListener('click', () => setOpen(!open))

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return

    const name = nameInput.value.trim()
    errorBox.textContent = ''
    nameInput.removeAttribute('aria-invalid')

    if (!name) {
      errorBox.textContent = 'Every habit needs a name.'
      nameInput.setAttribute('aria-invalid', 'true')
      nameInput.focus()
      return
    }
    if (name.length > 60) {
      errorBox.textContent = `${name.length} characters is too many — 60 is the limit.`
      nameInput.focus()
      return
    }
    if (!dayField.isValid()) {
      errorBox.textContent = 'Pick at least one day of the week.'
      return
    }
    if (reminderToggle.checked && !reminderTime.value) {
      errorBox.textContent = 'Choose a time, or turn the reminder off.'
      reminderTime.focus()
      return
    }

    busy = true
    submit.disabled = true
    submit.textContent = 'Adding…'
    try {
      await onAdd({
        name,
        color: colorField.get(),
        targetDays: dayField.get(),
        reminderEnabled: reminderToggle.checked,
        reminderTime: reminderToggle.checked ? reminderTime.value : null,
      })
      nameInput.value = ''
      colorField.set('#6366f1')
      reminderToggle.checked = false
      reminderTime.disabled = true
      setOpen(false)
    } catch (error) {
      errorBox.textContent = error.message
      nameInput.setAttribute('aria-invalid', 'true')
    } finally {
      busy = false
      submit.disabled = false
      submit.textContent = 'Add habit'
    }
  }

  wrap.open = () => setOpen(true)
  wrap.focusInput = () => {
    setOpen(true)
    nameInput.focus()
  }
  return wrap
}
