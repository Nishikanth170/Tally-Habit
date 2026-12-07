/**
 * In-memory stand-in for api.js, used only by the demo preview (no Supabase
 * project configured). Same function shapes, no network, nothing persisted.
 */
import { addDays, parseDate, toISODate, todayISO } from './dates.js'

const today = todayISO()
const habits = []
const logs = new Map() // habitId → Map<dateISO, note>

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `id-${Math.random().toString(16).slice(2)}`

function seedHabit({ name, color, days, createdAt, offsets, reminder = null }) {
  const id = uid()
  habits.push({
    id,
    user_id: 'demo',
    name,
    color,
    target_days: days,
    archived: false,
    position: habits.length,
    created_at: createdAt,
    reminder_enabled: Boolean(reminder),
    reminder_time: reminder,
  })
  const map = new Map()
  for (const [offset, note] of offsets) map.set(toISODate(addDays(parseDate(today), -offset)), note)
  logs.set(id, map)
  return id
}

// A 7-day current streak with an earlier 3-day run, plus a note today.
seedHabit({
  name: 'Read 20 pages',
  color: '#6366f1',
  days: [1, 2, 3, 4, 5, 6, 7],
  reminder: '20:30',
  createdAt: addDays(parseDate(today), -70).toISOString(),
  offsets: [
    [0, 'Finished chapter seven on the train.'],
    [1, ''],
    [2, ''],
    [3, ''],
    [4, ''],
    [5, ''],
    [6, ''],
    [8, ''],
    [9, ''],
    [10, ''],
    [15, ''],
    [17, ''],
    [18, ''],
    [21, ''],
    [24, ''],
    [25, ''],
    [30, ''],
  ],
})

seedHabit({
  name: 'Morning run',
  color: '#0f766e',
  days: [1, 3, 5],
  reminder: '06:45',
  createdAt: addDays(parseDate(today), -40).toISOString(),
  offsets: [1, 2, 4, 5, 7, 8, 11, 14, 15, 18, 21, 22, 28].map((offset) => [offset, '']),
})

seedHabit({
  name: 'Meditate',
  color: '#b45309',
  days: [1, 2, 3, 4, 5, 6, 7],
  reminder: '07:30',
  createdAt: addDays(parseDate(today), -14).toISOString(),
  offsets: [2, 3, 4, 5, 6, 9].map((offset) => [offset, '']),
})

seedHabit({
  name: 'Practice guitar',
  color: '#be123c',
  days: [2, 4, 6],
  createdAt: addDays(parseDate(today), -20).toISOString(),
  offsets: [],
})

const delay = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 160))

function clone(habit) {
  return { ...habit, target_days: [...habit.target_days] }
}

function find(id) {
  const habit = habits.find((entry) => entry.id === id)
  if (!habit) throw new Error('That habit is gone.')
  return habit
}

export async function listHabits() {
  return delay(habits.map(clone))
}

export async function createHabit({
  name,
  color,
  targetDays,
  position,
  reminderEnabled = false,
  reminderTime = null,
}) {
  const habit = {
    id: uid(),
    user_id: 'demo',
    name: name.trim(),
    color,
    target_days: [...targetDays],
    archived: false,
    position,
    created_at: new Date().toISOString(),
    reminder_enabled: reminderEnabled,
    reminder_time: reminderEnabled ? reminderTime : null,
  }
  habits.push(habit)
  logs.set(habit.id, new Map())
  return delay(clone(habit))
}

export async function updateHabit(id, patch) {
  const habit = find(id)
  if (typeof patch.name === 'string') habit.name = patch.name.trim()
  if (typeof patch.color === 'string') habit.color = patch.color
  if (Array.isArray(patch.targetDays)) habit.target_days = [...patch.targetDays]
  if (typeof patch.archived === 'boolean') habit.archived = patch.archived
  if (typeof patch.position === 'number') habit.position = patch.position
  if (typeof patch.reminderEnabled === 'boolean') habit.reminder_enabled = patch.reminderEnabled
  if ('reminderTime' in patch) habit.reminder_time = patch.reminderTime || null
  return delay(clone(habit))
}

export async function deleteHabit(id) {
  const index = habits.findIndex((entry) => entry.id === id)
  if (index >= 0) habits.splice(index, 1)
  logs.delete(id)
  return delay(true)
}

export async function reorderHabits(items) {
  for (const { id, position } of items) {
    const habit = habits.find((entry) => entry.id === id)
    if (habit) habit.position = position
  }
  return delay(true)
}

export async function listLogs(sinceISO) {
  const rows = []
  for (const [habit_id, map] of logs) {
    for (const [log_date, note] of map) {
      if (log_date >= sinceISO) rows.push({ habit_id, log_date, note })
    }
  }
  rows.sort((a, b) => a.log_date.localeCompare(b.log_date))
  return delay(rows)
}

export async function addLog({ habitId, dateISO }) {
  if (!logs.has(habitId)) logs.set(habitId, new Map())
  const map = logs.get(habitId)
  if (!map.has(dateISO)) map.set(dateISO, '')
  return delay({ id: uid(), habit_id: habitId, log_date: dateISO, note: map.get(dateISO) })
}

export async function removeLog({ habitId, dateISO }) {
  logs.get(habitId)?.delete(dateISO)
  return delay(true)
}

export async function setLogNote({ habitId, dateISO, note }) {
  if (!logs.has(habitId)) logs.set(habitId, new Map())
  const map = logs.get(habitId)
  map.set(dateISO, note.trim())
  return delay({ id: uid(), habit_id: habitId, log_date: dateISO, note: note.trim() || null })
}
