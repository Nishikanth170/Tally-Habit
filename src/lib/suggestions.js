/**
 * Starter habits and the "pairs well with" relations between them.
 * Pure data, no DOM — the Habits page and the empty state read from here.
 */

export const SUGGESTIONS = [
  {
    id: 'read',
    name: 'Read 20 pages',
    color: '#6366f1',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '20:30',
    related: ['journal', 'stretch'],
  },
  {
    id: 'journal',
    name: 'Journal one line',
    color: '#7c3aed',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '21:30',
    related: ['read', 'meditate'],
  },
  {
    id: 'meditate',
    name: 'Meditate 5 minutes',
    color: '#b45309',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '07:30',
    related: ['journal', 'walk'],
  },
  {
    id: 'walk',
    name: 'Walk 20 minutes',
    color: '#0f766e',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '18:00',
    related: ['stretch', 'water'],
  },
  {
    id: 'stretch',
    name: 'Stretch for 5 minutes',
    color: '#0891b2',
    days: [1, 2, 3, 4, 5],
    reminder: '08:00',
    related: ['walk', 'run'],
  },
  {
    id: 'run',
    name: 'Morning run',
    color: '#16694f',
    days: [1, 3, 5],
    reminder: '06:45',
    related: ['stretch', 'water'],
  },
  {
    id: 'water',
    name: 'Drink eight glasses',
    color: '#0e7490',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '12:00',
    related: ['walk'],
  },
  {
    id: 'guitar',
    name: 'Practice guitar',
    color: '#be123c',
    days: [2, 4, 6],
    reminder: '19:00',
    related: ['read'],
  },
  {
    id: 'sleep',
    name: 'Lights out by 23:00',
    color: '#4d7c0f',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '22:30',
    related: ['read'],
  },
  {
    id: 'floss',
    name: 'Floss',
    color: '#c2410c',
    days: [1, 2, 3, 4, 5, 6, 7],
    reminder: '22:00',
    related: ['sleep'],
  },
  {
    id: 'study',
    name: 'Study for 25 minutes',
    color: '#4338ca',
    days: [1, 2, 3, 4, 5],
    reminder: '17:30',
    related: ['read'],
  },
  {
    id: 'cook',
    name: 'Cook one meal',
    color: '#b45309',
    days: [2, 4, 6, 7],
    reminder: '18:30',
    related: ['walk'],
  },
]

const byId = new Map(SUGGESTIONS.map((entry) => [entry.id, entry]))

export function suggestionById(id) {
  return byId.get(id) || null
}

/**
 * Suggestions that pair with the habits the person already keeps, minus the
 * ones they already track. Order follows the existing habits, most recent last.
 */
export function relatedSuggestions(habits, limit = 3) {
  const tracked = new Set((habits || []).map((habit) => habit.name.trim().toLowerCase()))
  const lookingFor = new Set()

  for (const habit of habits || []) {
    const key = habit.name.trim().toLowerCase()
    const source = SUGGESTIONS.find((entry) => entry.name.toLowerCase() === key)
    if (!source) continue
    for (const id of source.related) lookingFor.add(id)
  }

  if (!lookingFor.size) return []

  return [...lookingFor]
    .map((id) => byId.get(id))
    .filter(Boolean)
    .filter((entry) => !tracked.has(entry.name.toLowerCase()))
    .slice(0, limit)
}

/** Suggestions to offer someone who has nothing yet. */
export function starterSuggestions(limit = 3) {
  return SUGGESTIONS.filter((entry) => ['read', 'walk', 'meditate'].includes(entry.id)).slice(0, limit)
}

export function toHabitPayload(suggestion) {
  return {
    name: suggestion.name,
    color: suggestion.color,
    targetDays: [...suggestion.days],
    reminderEnabled: Boolean(suggestion.reminder),
    reminderTime: suggestion.reminder || null,
  }
}
