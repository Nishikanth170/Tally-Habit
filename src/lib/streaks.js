/**
 * Streak maths — pure functions, no DOM, no Supabase, no clock of their own.
 * `today` is always passed in so the behaviour is testable.
 *
 * Rules:
 *  - Only scheduled days count. A day the habit is not scheduled on is skipped
 *    entirely; it neither extends nor breaks a streak.
 *  - A scheduled day without a log breaks the streak.
 *  - The current day is patient: if today is scheduled and not stamped yet,
 *    yesterday's streak is still shown. Once the day is over, the miss counts.
 */
import { addDays, isoWeekday, parseDate, toISODate, DEFAULT_TARGET_DAYS } from './dates.js'

const MAX_DAYS = 4000

/** Accept strings, {log_date} rows or {date} objects → Set of 'YYYY-MM-DD'. */
export function normaliseLogDates(logs) {
  const dates = new Set()
  if (!logs) return dates
  for (const entry of logs) {
    const value =
      typeof entry === 'string' ? entry : (entry?.log_date ?? entry?.date ?? null)
    if (typeof value === 'string' && value.length >= 10) dates.add(value.slice(0, 10))
  }
  return dates
}

function normaliseTargetDays(targetDays) {
  const days = Array.isArray(targetDays)
    ? targetDays.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
    : []
  return days.length ? [...new Set(days)].sort((a, b) => a - b) : DEFAULT_TARGET_DAYS
}

export function isScheduled(dateOrISO, targetDays) {
  const days = normaliseTargetDays(targetDays)
  const date = typeof dateOrISO === 'string' ? parseDate(dateOrISO) : dateOrISO
  return days.includes(isoWeekday(date))
}

function startOf(habit) {
  const raw = habit?.startDate
  return typeof raw === 'string' && raw.length >= 10 ? raw.slice(0, 10) : null
}

/**
 * @param {object} habit
 * @param {Array|Set} habit.logs     logs or date strings
 * @param {number[]} habit.targetDays ISO weekdays, 1–7
 * @param {string} habit.total      (unused, kept for readability of call sites)
 * @param {string} habit.startDate  'YYYY-MM-DD' the habit existed from
 * @param {string} habit.today      'YYYY-MM-DD' in the user's local zone
 * @param {number} [habit.windowDays=30]
 */
export function computeHabitStats(habit) {
  const { logs, targetDays, today, windowDays = 30 } = habit
  const done = normaliseLogDates(logs)
  const todayDate = parseDate(today)
  const todayIso = toISODate(todayDate)
  const days = normaliseTargetDays(targetDays)
  const startISO = startOf(habit)

  const scheduledOn = (date) => days.includes(isoWeekday(date))
  const existsOn = (iso) => !startISO || iso >= startISO

  // ---- current streak -----------------------------------------------------
  let current = 0
  if (scheduledOn(todayDate) && done.has(todayIso)) current = 1
  let cursor = addDays(todayDate, -1)
  for (let guard = 0; guard < MAX_DAYS; guard += 1) {
    const iso = toISODate(cursor)
    if (!existsOn(iso)) break
    if (scheduledOn(cursor)) {
      if (!done.has(iso)) break
      current += 1
    }
    cursor = addDays(cursor, -1)
  }

  // ---- longest streak -----------------------------------------------------
  let longest = 0
  let run = 0
  const firstIso = earliestDate(done, startISO, todayIso)
  let walker = parseDate(firstIso)
  for (let guard = 0; guard < MAX_DAYS && walker <= todayDate; guard += 1) {
    const iso = toISODate(walker)
    if (scheduledOn(walker) && existsOn(iso)) {
      if (done.has(iso)) {
        run += 1
        if (run > longest) longest = run
      } else if (iso !== todayIso) {
        run = 0
      }
    }
    walker = addDays(walker, 1)
  }
  if (current > longest) longest = current

  // ---- completion rate over the trailing window ---------------------------
  const windowStart = addDays(todayDate, -(windowDays - 1))
  let scheduledDays = 0
  let completedDays = 0
  let rateCursor = new Date(windowStart.getTime())
  for (let guard = 0; guard < MAX_DAYS && rateCursor <= todayDate; guard += 1) {
    const iso = toISODate(rateCursor)
    if (existsOn(iso) && scheduledOn(rateCursor)) {
      scheduledDays += 1
      if (done.has(iso)) completedDays += 1
    }
    rateCursor = addDays(rateCursor, 1)
  }

  return {
    current,
    longest,
    completionRate: scheduledDays ? completedDays / scheduledDays : 0,
    scheduledDays,
    completedDays,
    windowDays,
  }
}

function earliestDate(done, startISO, todayIso) {
  let earliest = startISO && startISO < todayIso ? startISO : todayIso
  for (const iso of done) {
    if (iso < earliest && iso <= todayIso) earliest = iso
  }
  return earliest
}

/**
 * A GitHub-style grid: `weeks` columns, Monday→Sunday rows, ending with the
 * week that contains `today`. Returns an array of columns of day objects.
 */
export function buildHeatmap(habit) {
  const { logs, targetDays, today, weeks = 7 } = habit
  const done = normaliseLogDates(logs)
  const todayDate = parseDate(today)
  const todayIso = toISODate(todayDate)
  const monday = addDays(todayDate, -(isoWeekday(todayDate) - 1))
  const start = addDays(monday, -(weeks - 1) * 7)

  const columns = []
  for (let w = 0; w < weeks; w += 1) {
    const column = []
    for (let d = 0; d < 7; d += 1) {
      const date = addDays(start, w * 7 + d)
      const iso = toISODate(date)
      let status
      if (iso > todayIso) status = 'future'
      else if (!isScheduled(date, targetDays)) status = 'off'
      else if (done.has(iso)) status = 'done'
      else status = 'missed'
      column.push({ iso, weekday: isoWeekday(date), status })
    }
    columns.push(column)
  }
  return columns
}
