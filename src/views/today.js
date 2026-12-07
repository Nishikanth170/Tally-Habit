/** Today: the ledger page you stamp. */
import { h, icon } from '../lib/dom.js'
import { formatDayMonth, formatWeekday, parseDate } from '../lib/dates.js'
import { isScheduled } from '../lib/streaks.js'
import { createHabitRow } from '../components/habit-item.js'
import { createAddHabitForm } from '../components/add-habit-form.js'
import { relatedSuggestions, starterSuggestions, toHabitPayload } from '../lib/suggestions.js'

export function mountToday(root, { store }) {
  const today = store.get().today
  let focusKey = null
  let dragId = null
  let dragging = false

  const summary = h('p', { class: 'today-summary' })
  const banner = h('div', { class: 'banner-slot', role: 'status', 'aria-live': 'polite' })
  const list = h('ul', { class: 'ledger', 'aria-label': 'Habits to stamp today' })
  const listRegion = h('div', { class: 'list-region' })
  const addForm = createAddHabitForm({ onAdd: (payload) => store.addHabit(payload) })

  const el = h(
    'main',
    { class: 'page' },
    h(
      'section',
      { class: 'today', 'aria-labelledby': 'today-title' },
      h(
        'h1',
        { class: 'today-date', id: 'today-title' },
        h('span', { class: 'today-weekday' }, formatWeekday(parseDate(today))),
        h('span', { class: 'today-month' }, formatDayMonth(parseDate(today))),
      ),
      summary,
    ),
    addForm,
    banner,
    listRegion,
    h(
      'footer',
      { class: 'page-foot' },
      h(
        'p',
        {},
        'Dates follow this device’s time zone. Everything is stored as a plain calendar day.',
      ),
    ),
  )

  root.append(el)
  listRegion.replaceChildren(list)

  const unsubscribe = store.subscribe(render)
  render()

  list.addEventListener('dragstart', handleDragStart)
  list.addEventListener('dragend', handleDragEnd)
  list.addEventListener('dragover', handleDragOver)

  return () => {
    unsubscribe()
    list.removeEventListener('dragstart', handleDragStart)
    list.removeEventListener('dragend', handleDragEnd)
    list.removeEventListener('dragover', handleDragOver)
    el.remove()
  }

  /* --------------------------------------------------------------- render */
  function render() {
    const state = store.get()
    renderBanner(state)
    renderSummary(state)

    if (state.loading) {
      renderSkeleton()
      listRegion.replaceChildren(list)
      restoreFocus()
      return
    }

    const active = store.activeHabits()
    list.replaceChildren()

    if (!active.length && !state.error) {
      listRegion.replaceChildren(emptyState())
      restoreFocus()
      return
    }

    const related = relatedSuggestions(active)
    active.forEach((habit, index) => {
      list.append(
        createHabitRow({
          habit,
          logMap: store.logsOf(habit.id),
          today,
          expanded: state.expanded.has(habit.id),
          editing: state.editing.has(habit.id),
          archived: false,
          canMoveUp: index > 0,
          canMoveDown: index < active.length - 1,
          related: state.expanded.has(habit.id) ? related : [],
          onToggle: store.toggle,
          onExpand: store.toggleExpanded,
          onEdit: store.startEditing,
          onSave: store.saveHabit,
          onCancelEdit: store.cancelEditing,
          onArchive: store.setArchived,
          onDelete: store.remove,
          onNote: store.editNote,
          onMove: store.move,
          onAddSuggested: (suggestion) => store.addHabit(toHabitPayload(suggestion)),
        }),
      )
    })

    listRegion.replaceChildren(list)
    restoreFocus()
  }

  function renderBanner(state) {
    banner.replaceChildren()
    if (!navigator.onLine) {
      banner.append(
        h(
          'p',
          { class: 'banner banner--warn' },
          'You are offline. A stamp will be saved once the connection returns.',
        ),
      )
    }
    if (state.error) {
      banner.append(
        h(
          'p',
          { class: 'banner banner--error' },
          state.error,
          ' ',
          h(
            'button',
            { type: 'button', class: 'link-btn', onclick: () => store.load({ force: true }) },
            'Try again',
          ),
        ),
      )
    }
  }

  function renderSummary(state) {
    if (state.loading) {
      summary.replaceChildren(h('span', {}, 'Reading today’s page…'))
      return
    }
    const active = store.activeHabits()
    if (!active.length) {
      summary.replaceChildren(h('span', {}, 'Nothing to stamp yet.'))
      return
    }
    const scheduled = active.filter((habit) => isScheduled(today, habit.target_days))
    if (!scheduled.length) {
      summary.replaceChildren(h('span', {}, 'Nothing scheduled today. A rest day counts too.'))
      return
    }
    const done = scheduled.filter((habit) => store.logsOf(habit.id).has(today)).length
    summary.replaceChildren(
      h('span', { class: 'summary-count' }, `${done} of ${scheduled.length}`),
      h(
        'span',
        {},
        done === scheduled.length ? ' stamped — today is closed.' : ' stamped today.',
      ),
    )
  }

  function renderSkeleton() {
    list.replaceChildren(...[0, 1, 2].map(() => skeletonRow()))
  }

  function emptyState() {
    const starters = starterSuggestions()
    return h(
      'div',
      { class: 'empty' },
      h('span', { class: 'empty-mark', 'aria-hidden': 'true' }, icon('check')),
      h('h2', { class: 'empty-title' }, 'A blank page, for now'),
      h(
        'p',
        { class: 'empty-copy' },
        'Start with one habit you could do before lunch. You can add the rest after it sticks.',
      ),
      h(
        'button',
        { type: 'button', class: 'btn btn-primary', onclick: () => addForm.focusInput() },
        'Add your first habit',
      ),
      starters.length
        ? h(
            'div',
            { class: 'empty-starters' },
            h('p', { class: 'hint' }, 'Or take one of these, reminder included:'),
            h(
              'div',
              { class: 'chip-row' },
              ...starters.map((suggestion) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'chip',
                    style: { '--chip-color': suggestion.color },
                    onclick: () => store.addHabit(toHabitPayload(suggestion)),
                  },
                  suggestion.name,
                ),
              ),
            ),
          )
        : null,
    )
  }

  /* ----------------------------------------------------------------- drag */
  function handleDragStart(event) {
    const row = event.target.closest('.habit')
    if (!row) return
    dragId = row.dataset.id
    dragging = true
    row.classList.add('is-dragging')
    event.dataTransfer.effectAllowed = 'move'
    try {
      event.dataTransfer.setData('text/plain', dragId)
    } catch {
      /* Safari can throw on synthetic drags. */
    }
  }

  function handleDragOver(event) {
    if (!dragging || !dragId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const dragged = list.querySelector('.is-dragging')
    if (!dragged) return

    const rows = [...list.querySelectorAll('.habit:not(.is-dragging)')]
    const nextRow = rows.find((row) => {
      const box = row.getBoundingClientRect()
      return event.clientY < box.top + box.height / 2
    })
    if (nextRow) {
      if (nextRow.previousElementSibling !== dragged) list.insertBefore(dragged, nextRow)
    } else if (list.lastElementChild !== dragged) {
      list.append(dragged)
    }
  }

  function handleDragEnd() {
    if (!dragging) return
    dragging = false
    dragId = null
    list.querySelectorAll('.is-dragging').forEach((row) => row.classList.remove('is-dragging'))

    const ids = [...list.querySelectorAll('.habit')].map((row) => row.dataset.id)
    const state = store.get()
    const changed = ids.some((id, index) => {
      const habit = state.habits.find((entry) => entry.id === id)
      return habit && (habit.position ?? 0) !== index
    })
    if (changed) store.persistOrder(ids)
  }

  function restoreFocus() {
    if (!focusKey) return
    const target = el.querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`)
    target?.focus({ preventScroll: true })
  }

  // Expose a focus hook for the shell-level keyboard shortcut.
  el.restoreFocus = (key) => {
    focusKey = key
    restoreFocus()
    focusKey = null
  }
}

function skeletonRow() {
  return h(
    'li',
    { class: 'habit habit--skeleton', 'aria-hidden': 'true' },
    h(
      'div',
      { class: 'habit-main' },
      h('span', { class: 'skeleton skeleton-stamp' }),
      h(
        'span',
        { class: 'skeleton-stack' },
        h('span', { class: 'skeleton skeleton-line skeleton-line--wide' }),
        h('span', { class: 'skeleton skeleton-line' }),
      ),
      h('span', { class: 'skeleton skeleton-pill' }),
    ),
  )
}
