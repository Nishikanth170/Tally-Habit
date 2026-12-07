/**
 * Date helpers. Everything is a plain local calendar date; timestamps and
 * time zones never leak into the data model.
 */

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const DEFAULT_TARGET_DAYS = [1, 2, 3, 4, 5, 6, 7]

/** 'YYYY-MM-DD' → Date at local midnight. */
export function parseDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** Date → 'YYYY-MM-DD' using local calendar fields. */
export function toISODate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayISO(now = new Date()) {
  return toISODate(now)
}

export function addDays(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + amount)
  return next
}

/** ISO weekday: Monday = 1 … Sunday = 7. */
export function isoWeekday(date) {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

/** "Sunday, 7 December" in the user's locale. */
export function formatDateLong(date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)
}

/** "Sunday" */
export function formatWeekday(date) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(date)
}

/** "7 December" */
export function formatDayMonth(date) {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long' }).format(date)
}

/** "7 Dec" — used in heatmap tooltips. */
export function formatDateShort(date) {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date)
}

export function formatWeekdayList(targetDays) {
  const days = Array.isArray(targetDays) && targetDays.length ? targetDays : DEFAULT_TARGET_DAYS
  if (days.length === 7) return 'Every day'
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays'
  if (days.length === 2 && days.includes(6) && days.includes(7)) return 'Weekends'
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_LABELS[d - 1])
    .join(', ')
}
