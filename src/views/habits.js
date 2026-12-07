/** Habits: manage the list, add more, archive, and find a habit to pair. */
import { h, icon } from '../lib/dom.js'
import { createHabitRow } from '../components/habit-item.js'
import { createAddHabitForm } from '../components/add-habit-form.js'
import { relatedSuggestions, toHabitPayload } from '../lib/suggestions.js'

export function mountHabits(root, { store }) {
  const today = store.get().today
  const summary = h('p', { class: 'page-lead' })
  const activeRegion = h('div')
  const archivedRegion = h('div')
  const pairsRegion = h('div')
  const addForm = createAddHabitForm({ onAdd: (payload) => store.addHabit(payload) })

  const el = h(
    'main',
    { class: 'page' },
    h(
      'header',
      { class: 'page-head' },
      h('h1', { class: 'page-title' }, 'Habits'),
      summary,
    ),
    addForm,
    activeRegion,
    pairsRegion,
    archivedRegion,
  )

  root.append(el)
  const unsubscribe = store.subscribe(render)
  render()

  return () => {
    unsubscribe()
    el.remove()
  }

  function render() {
    const state = store.get()
    const active = store.activeHabits()
    const archived = store.archivedHabits()

    if (state.loading) {
      summary.replaceChildren(h('span', {}, 'Reading your habits…'))
      activeRegion.replaceChildren()
      archivedRegion.replaceChildren()
      pairsRegion.replaceChildren()
      return
    }

    summary.replaceChildren(
      h('span', {}, `${active.length} tracked`),
      h('span', { class: 'dot-sep', 'aria-hidden': 'true' }, '·'),
      h('span', {}, `${archived.length} archived`),
    )

    activeRegion.replaceChildren(activeList(active))
    pairsRegion.replaceChildren(pairs(active))
    archivedRegion.replaceChildren(archivedList(archived))
  }

  function activeList(active) {
    const related = relatedSuggestions(active)
    const list = h('ul', { class: 'ledger', 'aria-label': 'Active habits' })

    active.forEach((habit, index) => {
      list.append(
        createHabitRow({
          habit,
          logMap: store.logsOf(habit.id),
          today,
          expanded: store.get().expanded.has(habit.id),
          editing: store.get().editing.has(habit.id),
          archived: false,
          canMoveUp: index > 0,
          canMoveDown: index < active.length - 1,
          related: store.get().expanded.has(habit.id) ? related : [],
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

    return list
  }

  function pairs(active) {
    const suggestions = relatedSuggestions(active, 4)
    if (!suggestions.length) return null

    return h(
      'section',
      { class: 'pairs', 'aria-labelledby': 'pairs-title' },
      h(
        'header',
        { class: 'section-head' },
        h('h2', { class: 'section-title', id: 'pairs-title' }, 'Pairs well with what you keep'),
        h('span', { class: 'section-count' }, 'one press to add'),
      ),
      h(
        'div',
        { class: 'chip-row' },
        ...suggestions.map((suggestion) =>
          h(
            'button',
            {
              type: 'button',
              class: 'chip chip--add',
              style: { '--chip-color': suggestion.color },
              onclick: () => store.addHabit(toHabitPayload(suggestion)),
            },
            icon('plus'),
            suggestion.name,
          ),
        ),
      ),
    )
  }

  function archivedList(archived) {
    if (!archived.length) return null

    const list = h('ul', { class: 'ledger ledger--archived', 'aria-label': 'Archived habits' })
    archived.forEach((habit) => {
      list.append(
        createHabitRow({
          habit,
          logMap: store.logsOf(habit.id),
          today,
          expanded: store.get().expanded.has(habit.id),
          editing: false,
          archived: true,
          canMoveUp: false,
          canMoveDown: false,
          related: [],
          onToggle: () => {},
          onExpand: store.toggleExpanded,
          onEdit: store.startEditing,
          onSave: store.saveHabit,
          onCancelEdit: store.cancelEditing,
          onArchive: store.setArchived,
          onDelete: store.remove,
          onNote: store.editNote,
          onMove: () => {},
          onAddSuggested: () => {},
        }),
      )
    })

    return h(
      'section',
      { class: 'archived', 'aria-labelledby': 'archived-title' },
      h(
        'header',
        { class: 'section-head' },
        h('h2', { class: 'section-title', id: 'archived-title' }, 'Archived'),
        h('span', { class: 'section-count' }, `${archived.length} kept out of the way`),
      ),
      list,
    )
  }
}
