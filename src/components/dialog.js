/** Small modal dialog wrapped around <dialog> so focus and Esc come free. */
import { h } from '../lib/dom.js'

export function openConfirm({ title, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'danger' }) {
  return new Promise((resolve) => {
    let settled = false

    const finish = (value) => {
      if (settled) return
      settled = true
      resolve(value)
      dialog.close()
    }

    const dialog = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': 'dialog-title' },
      h(
        'div',
        { class: 'dialog-body' },
        h('h2', { class: 'dialog-title', id: 'dialog-title' }, title),
        body,
        h(
          'div',
          { class: 'dialog-actions' },
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => finish(false) }, cancelLabel),
          h(
            'button',
            { type: 'button', class: `btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`, onclick: () => finish(true) },
            confirmLabel,
          ),
        ),
      ),
    )

    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      finish(false)
    })
    dialog.addEventListener('close', () => {
      finish(false)
      dialog.remove()
    })

    document.body.append(dialog)
    dialog.showModal()
    dialog.querySelector('.dialog-actions .btn:last-child')?.focus()
  })
}

/** Note editor for a single day. Resolves to the note string or null. */
export function openNoteDialog({ habitName, dateLabel, initialNote = '', maxLength = 500 }) {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      resolve(value)
      dialog.close()
    }

    const textarea = h('textarea', {
      class: 'textarea',
      id: 'note-input',
      rows: 4,
      maxlength: maxLength,
      placeholder: 'What made today work, or get in the way?',
    })
    textarea.value = initialNote

    const dialog = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': 'note-title' },
      h(
        'form',
        {
          class: 'dialog-body',
          onsubmit: (event) => {
            event.preventDefault()
            finish(textarea.value)
          },
        },
        h('h2', { class: 'dialog-title', id: 'note-title' }, `Note for ${habitName}`),
        h('p', { class: 'dialog-meta' }, dateLabel),
        h('label', { class: 'visually-hidden', for: 'note-input' }, 'Note'),
        textarea,
        h(
          'div',
          { class: 'dialog-actions' },
          h(
            'button',
            { type: 'button', class: 'btn btn-ghost', onclick: () => finish(null) },
            'Cancel',
          ),
          h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save note'),
        ),
      ),
    )

    dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      finish(null)
    })
    dialog.addEventListener('close', () => {
      finish(null)
      dialog.remove()
    })

    document.body.append(dialog)
    dialog.showModal()
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
  })
}
