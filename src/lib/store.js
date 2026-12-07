/**
 * One store for habits and logs, shared by every signed-in page.
 * Owns the optimistic updates so Today, Habits and Insights cannot drift apart.
 */
import * as defaultApi from './api.js'
import { toast } from './toast.js'
import { openConfirm, openNoteDialog } from '../components/dialog.js'
import { addDays, formatDateLong, parseDate, toISODate, todayISO } from './dates.js'

const HISTORY_DAYS = 400

export function createHabitStore(api = defaultApi, options = {}) {
  const state = {
    habits: [],
    logs: new Map(), // habitId → Map<dateISO, note>
    loading: true,
    error: null,
    expanded: new Set(),
    editing: new Set(),
    today: options.today || todayISO(),
  }

  const listeners = new Set()
  let token = 0
  let loaded = false

  const get = () => state
  const subscribe = (fn) => {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }
  const notify = () => {
    for (const fn of [...listeners]) fn(state)
  }

  function reset() {
    token += 1
    state.habits = []
    state.logs = new Map()
    state.loading = true
    state.error = null
    state.expanded.clear()
    state.editing.clear()
    loaded = false
    notify()
  }

  async function load({ force = false } = {}) {
    if (loaded && !force) return
    const mine = ++token
    state.loading = true
    state.error = null
    notify()

    try {
      const since = toISODate(addDays(parseDate(state.today), -HISTORY_DAYS))
      const [habits, logs] = await Promise.all([api.listHabits(), api.listLogs(since)])
      if (mine !== token) return
      state.habits = habits
      state.logs = groupLogs(logs)
      state.loading = false
      loaded = true
      notify()
    } catch (error) {
      if (mine !== token) return
      state.loading = false
      state.error = error.message
      notify()
    }
  }

  const logsOf = (habitId) => state.logs.get(habitId) || new Map()

  const activeHabits = () =>
    state.habits
      .filter((habit) => !habit.archived)
      .sort(
        (a, b) =>
          (a.position ?? 0) - (b.position ?? 0) ||
          String(a.created_at).localeCompare(String(b.created_at)),
      )

  const archivedHabits = () =>
    state.habits
      .filter((habit) => habit.archived)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))

  const nextPosition = () =>
    state.habits.reduce((max, habit) => Math.max(max, habit.position ?? 0), -1) + 1

  /* ------------------------------------------------------------- mutations */

  async function toggle(habit) {
    const map = new Map(logsOf(habit.id))
    const previous = new Map(map)
    const wasDone = map.has(state.today)

    if (wasDone) map.delete(state.today)
    else map.set(state.today, '')
    state.logs.set(habit.id, map)
    notify()

    try {
      if (wasDone) await api.removeLog({ habitId: habit.id, dateISO: state.today })
      else await api.addLog({ habitId: habit.id, dateISO: state.today })
    } catch (error) {
      state.logs.set(habit.id, previous)
      notify()
      toast(error.message, { tone: 'error' })
    }
  }

  async function addHabit(payload) {
    const created = await api.createHabit({ ...payload, position: nextPosition() })
    state.habits.push(created)
    notify()
    toast(`“${created.name}” added.`)
    return created
  }

  async function saveHabit(habit, patch) {
    const previous = { ...habit }
    if (patch.name) habit.name = patch.name
    if (patch.color) habit.color = patch.color
    if (patch.targetDays) habit.target_days = patch.targetDays
    if (typeof patch.reminderEnabled === 'boolean') habit.reminder_enabled = patch.reminderEnabled
    if ('reminderTime' in patch) habit.reminder_time = patch.reminderTime
    state.editing.delete(habit.id)
    notify()

    try {
      const saved = await api.updateHabit(habit.id, patch)
      if (saved) Object.assign(habit, saved)
      notify()
      toast('Habit updated.')
    } catch (error) {
      Object.assign(habit, previous)
      state.editing.add(habit.id)
      notify()
      toast(error.message, { tone: 'error' })
    }
  }

  async function setArchived(habit, archived) {
    const previousPosition = habit.position
    habit.archived = archived
    if (!archived) habit.position = nextPosition()
    notify()

    try {
      const patch = archived
        ? { archived: true }
        : { archived: false, position: habit.position }
      const saved = await api.updateHabit(habit.id, patch)
      if (saved) Object.assign(habit, saved)
      notify()
      toast(
        archived
          ? `“${habit.name}” archived. Its history is kept.`
          : `“${habit.name}” is back.`,
      )
    } catch (error) {
      habit.archived = !archived
      habit.position = previousPosition
      notify()
      toast(error.message, { tone: 'error' })
    }
  }

  async function remove(habit) {
    const confirmed = await openConfirm({
      title: `Delete “${habit.name}”?`,
      body: 'Every stamped day goes with it. There is no undo.',
      confirmLabel: 'Delete habit',
      cancelLabel: 'Keep it',
    })
    if (!confirmed) return

    const snapshot = state.habits.slice()
    state.habits = state.habits.filter((entry) => entry.id !== habit.id)
    state.expanded.delete(habit.id)
    state.logs.delete(habit.id)
    notify()

    try {
      await api.deleteHabit(habit.id)
      toast(`“${habit.name}” deleted.`)
    } catch (error) {
      state.habits = snapshot
      state.expanded.add(habit.id)
      notify()
      toast(error.message, { tone: 'error' })
    }
  }

  async function editNote(habit, currentNote) {
    const value = await openNoteDialog({
      habitName: habit.name,
      dateLabel: formatDateLong(parseDate(state.today)),
      initialNote: currentNote || '',
    })
    if (value === null) return

    const map = new Map(logsOf(habit.id))
    if (!map.has(state.today)) {
      toast('Stamp today before adding a note.', { tone: 'error' })
      return
    }
    const previous = map.get(state.today) || ''
    map.set(state.today, value.trim())
    state.logs.set(habit.id, map)
    notify()

    try {
      await api.setLogNote({ habitId: habit.id, dateISO: state.today, note: value })
      notify()
      toast(value.trim() ? 'Note saved.' : 'Note cleared.')
    } catch (error) {
      map.set(state.today, previous)
      state.logs.set(habit.id, map)
      notify()
      toast(error.message, { tone: 'error' })
    }
  }

  /** Keyboard / button reorder by one place. */
  async function move(habit, direction) {
    const active = activeHabits()
    const index = active.findIndex((entry) => entry.id === habit.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= active.length) return

    const [moved] = active.splice(index, 1)
    active.splice(target, 0, moved)
    active.forEach((entry, position) => {
      entry.position = position
    })
    notify()

    try {
      await api.reorderHabits(active.map((entry) => ({ id: entry.id, position: entry.position })))
    } catch (error) {
      toast(error.message, { tone: 'error' })
      await load({ force: true })
    }
  }

  /** Persist the DOM order after a drag. */
  async function persistOrder(ids) {
    ids.forEach((id, position) => {
      const habit = state.habits.find((entry) => entry.id === id)
      if (habit) habit.position = position
    })
    notify()
    try {
      await api.reorderHabits(ids.map((id, position) => ({ id, position })))
    } catch (error) {
      toast(error.message, { tone: 'error' })
      await load({ force: true })
    }
  }

  /* ------------------------------------------------------------------ view */

  function toggleExpanded(habit) {
    if (state.expanded.has(habit.id)) state.expanded.delete(habit.id)
    else state.expanded.add(habit.id)
    notify()
  }

  function startEditing(habit) {
    state.editing.add(habit.id)
    state.expanded.add(habit.id)
    notify()
  }

  function cancelEditing(habit) {
    state.editing.delete(habit.id)
    notify()
  }

  return {
    get,
    subscribe,
    reset,
    load,
    logsOf,
    activeHabits,
    archivedHabits,
    nextPosition,
    toggle,
    addHabit,
    saveHabit,
    setArchived,
    remove,
    editNote,
    move,
    persistOrder,
    toggleExpanded,
    startEditing,
    cancelEditing,
  }
}

function groupLogs(rows) {
  const map = new Map()
  for (const row of rows) {
    if (!map.has(row.habit_id)) map.set(row.habit_id, new Map())
    map.get(row.habit_id).set(row.log_date, row.note || '')
  }
  return map
}
