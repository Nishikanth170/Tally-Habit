import { describe, expect, it } from 'vitest'
import { dueReminders, formatTimeLabel, minutesFromTime } from './reminders.js'

const TODAY = '2026-12-07' // Monday
const at = (hours, minutes = 0) => new Date(2026, 11, 7, hours, minutes, 0)

const habit = (overrides = {}) => ({
  id: 'h1',
  name: 'Read 20 pages',
  archived: false,
  reminder_enabled: true,
  reminder_time: '09:00',
  target_days: [1, 2, 3, 4, 5, 6, 7],
  ...overrides,
})

const noLogs = () => new Map()
const stamped = () => new Map([[TODAY, '']])

describe('minutesFromTime', () => {
  it('parses HH:MM', () => {
    expect(minutesFromTime('09:30')).toBe(570)
    expect(minutesFromTime('00:00')).toBe(0)
    expect(minutesFromTime('23:59')).toBe(1439)
  })

  it('rejects junk', () => {
    expect(minutesFromTime('')).toBeNull()
    expect(minutesFromTime('9:5')).toBeNull()
    expect(minutesFromTime('24:00')).toBeNull()
    expect(minutesFromTime(undefined)).toBeNull()
  })
})

describe('formatTimeLabel', () => {
  it('reads like a clock', () => {
    expect(formatTimeLabel('09:00')).toBe('9:00 am')
    expect(formatTimeLabel('13:05')).toBe('1:05 pm')
    expect(formatTimeLabel('00:15')).toBe('12:15 am')
    expect(formatTimeLabel('12:00')).toBe('12:00 pm')
  })
})

describe('dueReminders', () => {
  const base = { logsOf: noLogs, today: TODAY }

  it('is silent before the reminder time', () => {
    expect(dueReminders({ ...base, habits: [habit()], now: at(8, 59) })).toHaveLength(0)
  })

  it('fires at and after the reminder time', () => {
    expect(dueReminders({ ...base, habits: [habit()], now: at(9, 0) })).toHaveLength(1)
    expect(dueReminders({ ...base, habits: [habit()], now: at(10, 15) })).toHaveLength(1)
  })

  it('stops after the window so old nudges do not pile up', () => {
    expect(dueReminders({ ...base, habits: [habit()], now: at(12, 1) })).toHaveLength(0)
    expect(
      dueReminders({ ...base, habits: [habit()], now: at(12, 1), windowMinutes: 300 }),
    ).toHaveLength(1)
  })

  it('skips stamped, archived, unscheduled and disabled habits', () => {
    expect(dueReminders({ ...base, habits: [habit()], logsOf: stamped, now: at(9, 30) })).toHaveLength(0)
    expect(
      dueReminders({ ...base, habits: [habit({ archived: true })], now: at(9, 30) }),
    ).toHaveLength(0)
    expect(
      dueReminders({ ...base, habits: [habit({ reminder_enabled: false })], now: at(9, 30) }),
    ).toHaveLength(0)
    // Sunday habit, checked on Monday.
    expect(
      dueReminders({ ...base, habits: [habit({ target_days: [7] })], now: at(9, 30) }),
    ).toHaveLength(0)
    expect(
      dueReminders({ ...base, habits: [habit({ reminder_time: null })], now: at(9, 30) }),
    ).toHaveLength(0)
  })

  it('never repeats the same nudge', () => {
    const sent = new Set()
    const first = dueReminders({ ...base, habits: [habit()], now: at(9, 30), sent })
    first.forEach((h) => sent.add(`${h.id}:${TODAY}`))
    expect(dueReminders({ ...base, habits: [habit()], now: at(9, 31), sent })).toHaveLength(0)
  })

  it('returns every habit that is due', () => {
    const habits = [
      habit({ id: 'a', reminder_time: '07:00' }),
      habit({ id: 'b', reminder_time: '09:30' }),
      habit({ id: 'c', reminder_time: '18:00' }),
    ]
    const due = dueReminders({ ...base, habits, now: at(9, 45) })
    expect(due.map((h) => h.id)).toEqual(['a', 'b'])
  })
})
