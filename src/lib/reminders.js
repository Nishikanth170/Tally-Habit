/**
 * Reminder maths and the in-tab reminder loop.
 *
 * A nudge fires when: the habit has a reminder, is not archived, is scheduled
 * today, has not been stamped today, and its reminder time passed less than
 * `windowMinutes` ago. Opening the tab hours later does not spray old nudges.
 */
import { isScheduled } from './streaks.js'

export function minutesFromTime(value) {
  if (typeof value !== 'string') return null
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function formatTimeLabel(value) {
  const minutes = minutesFromTime(value)
  if (minutes === null) return ''
  const hours = Math.floor(minutes / 60)
  const rest = String(minutes % 60).padStart(2, '0')
  const suffix = hours < 12 ? 'am' : 'pm'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${hour12}:${rest} ${suffix}`
}

function localMinutes(date) {
  return date.getHours() * 60 + date.getMinutes()
}

/**
 * @param {object} input
 * @param {Array} input.habits
 * @param {(habitId: string) => Map<string, string>} input.logsOf
 * @param {Date} [input.now]
 * @param {Set<string>} [input.sent] keys already nudged this session
 * @param {string} input.today 'YYYY-MM-DD' in local time
 * @param {number} [input.windowMinutes]
 */
export function dueReminders({ habits, logsOf, today, now = new Date(), sent, windowMinutes = 180 }) {
  const nowMinutes = localMinutes(now)
  const already = sent || new Set()
  const due = []

  for (const habit of habits) {
    if (!habit || habit.archived || !habit.reminder_enabled) continue
    const reminder = minutesFromTime(habit.reminder_time)
    if (reminder === null) continue
    if (nowMinutes < reminder || nowMinutes - reminder >= windowMinutes) continue
    if (!isScheduled(today, habit.target_days)) continue
    if (logsOf(habit.id).has(today)) continue
    if (already.has(`${habit.id}:${today}`)) continue
    due.push(habit)
  }
  return due
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function notificationPermission() {
  return notificationsSupported() ? Notification.permission : 'unsupported'
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/**
 * Polls every 30 seconds while the app is open. Returns a stop function.
 */
export function startReminderLoop({ store, intervalMs = 30000, onDue, now = () => new Date() }) {
  const sent = new Set()

  const tick = () => {
    const state = store.get()
    if (state.loading || state.error) return
    const due = dueReminders({
      habits: state.habits,
      logsOf: (id) => store.logsOf(id),
      today: state.today,
      now: now(),
      sent,
    })
    for (const habit of due) {
      sent.add(`${habit.id}:${state.today}`)
      onDue(habit)
    }
  }

  tick()
  const id = setInterval(tick, intervalMs)
  return () => clearInterval(id)
}
