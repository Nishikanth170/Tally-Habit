import { describe, expect, it } from 'vitest'
import { computeHabitStats, buildHeatmap, isScheduled, normaliseLogDates } from './streaks.js'
import { addDays, parseDate, toISODate } from './dates.js'

// 2026-03-15 is a Sunday (ISO weekday 7).
const SUNDAY = '2026-03-15'
const MONDAY = '2026-03-09'

const day = (iso, offset) => toISODate(addDays(parseDate(iso), offset))
const weekdays = [1, 2, 3, 4, 5]

describe('normaliseLogDates', () => {
  it('accepts strings, rows and object dates', () => {
    const set = normaliseLogDates([
      '2026-03-15',
      { log_date: '2026-03-14', note: 'hi' },
      { date: '2026-03-13' },
      null,
      undefined,
    ])
    expect([...set].sort()).toEqual(['2026-03-13', '2026-03-14', '2026-03-15'])
  })

  it('handles a missing list', () => {
    expect(normaliseLogDates(undefined).size).toBe(0)
  })
})

describe('isScheduled', () => {
  it('matches ISO weekdays', () => {
    expect(isScheduled(MONDAY, weekdays)).toBe(true)
    expect(isScheduled('2026-03-14', weekdays)).toBe(false) // Saturday
    expect(isScheduled(SUNDAY, ['7'])).toBe(true)
    expect(isScheduled(SUNDAY, [7])).toBe(true)
  })

  it('treats an empty target as every day', () => {
    expect(isScheduled(SUNDAY, [])).toBe(true)
    expect(isScheduled(SUNDAY, undefined)).toBe(true)
  })
})

describe('computeHabitStats — current streak', () => {
  it('is zero with no logs', () => {
    const stats = computeHabitStats({ logs: [], targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(0)
    expect(stats.longest).toBe(0)
    expect(stats.completionRate).toBe(0)
  })

  it('counts consecutive stamps ending today', () => {
    const logs = [SUNDAY, day(SUNDAY, -1), day(SUNDAY, -2)]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(3)
  })

  it('breaks on a missed scheduled day', () => {
    const logs = [SUNDAY, day(SUNDAY, -2), day(SUNDAY, -3)]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(1)
  })

  it('does not punish a day that has not been stamped yet', () => {
    const logs = [day(SUNDAY, -1), day(SUNDAY, -2)]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(2)
  })

  it('skips days the habit is not scheduled on', () => {
    // Mon–Fri habit, stamped Mon–Fri, checked on Sunday.
    const logs = [MONDAY, day(MONDAY, 1), day(MONDAY, 2), day(MONDAY, 3), day(MONDAY, 4)]
    const stats = computeHabitStats({ logs, targetDays: weekdays, today: SUNDAY })
    expect(stats.current).toBe(5)
  })

  it('breaks when a scheduled weekday is missed even if the weekend came after', () => {
    const logs = ['2026-03-09', '2026-03-10', '2026-03-12', '2026-03-13']
    const stats = computeHabitStats({ logs, targetDays: weekdays, today: SUNDAY })
    // Wednesday 03-11 is missing, so only Thu–Fri survive.
    expect(stats.current).toBe(2)
  })

  it('never counts days before the habit existed', () => {
    const logs = ['2026-03-13', '2026-03-14', '2026-03-15']
    const stats = computeHabitStats({
      logs,
      targetDays: [1, 2, 3, 4, 5, 6, 7],
      startDate: '2026-03-13',
      today: SUNDAY,
    })
    expect(stats.current).toBe(3)
    expect(stats.longest).toBe(3)
  })
})

describe('computeHabitStats — longest streak', () => {
  it('remembers a longer run that has since ended', () => {
    const logs = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', SUNDAY]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(1)
    expect(stats.longest).toBe(4)
  })

  it('counts only scheduled days in a run', () => {
    const logs = ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13']
    const stats = computeHabitStats({ logs, targetDays: weekdays, today: SUNDAY })
    expect(stats.longest).toBe(5)
  })

  it('is never shorter than the current streak', () => {
    const logs = [day(SUNDAY, -1), SUNDAY]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.longest).toBeGreaterThanOrEqual(stats.current)
  })
})

describe('computeHabitStats — completion rate', () => {
  it('divides completed scheduled days by scheduled days in 30 days', () => {
    // 7 days of a daily habit, 5 of them stamped → 5/7 of the existing window.
    const logs = ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', SUNDAY]
    const stats = computeHabitStats({
      logs,
      targetDays: [1, 2, 3, 4, 5, 6, 7],
      startDate: '2026-03-09',
      today: SUNDAY,
    })
    expect(stats.scheduledDays).toBe(7)
    expect(stats.completedDays).toBe(5)
    expect(stats.completionRate).toBeCloseTo(5 / 7, 5)
  })

  it('only counts weekdays for a Mon–Fri habit', () => {
    const logs = [MONDAY, day(MONDAY, 1)]
    const stats = computeHabitStats({ logs, targetDays: weekdays, startDate: MONDAY, today: SUNDAY })
    expect(stats.scheduledDays).toBe(5)
    expect(stats.completedDays).toBe(2)
  })

  it('caps the window at 30 days', () => {
    const logs = []
    for (let i = 0; i < 40; i += 1) logs.push(day(SUNDAY, -i))
    const stats = computeHabitStats({
      logs,
      targetDays: [1, 2, 3, 4, 5, 6, 7],
      startDate: day(SUNDAY, -60),
      today: SUNDAY,
    })
    expect(stats.scheduledDays).toBe(30)
    expect(stats.completedDays).toBe(30)
    expect(stats.completionRate).toBe(1)
  })

  it('is zero for a habit created today with nothing stamped', () => {
    const stats = computeHabitStats({
      logs: [],
      targetDays: [1, 2, 3, 4, 5, 6, 7],
      startDate: SUNDAY,
      today: SUNDAY,
    })
    expect(stats.scheduledDays).toBe(1)
    expect(stats.completionRate).toBe(0)
  })

  it('accepts log rows from the API', () => {
    const logs = [
      { habit_id: 'a', log_date: '2026-03-14', note: null },
      { habit_id: 'a', log_date: '2026-03-15', note: 'read on the train' },
    ]
    const stats = computeHabitStats({ logs, targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(stats.current).toBe(2)
  })
})

describe('buildHeatmap', () => {
  it('returns 7 columns of 7 days ending in the current week', () => {
    const grid = buildHeatmap({ logs: [], targetDays: [1, 2, 3, 4, 5, 6, 7], today: SUNDAY })
    expect(grid).toHaveLength(7)
    expect(grid.every((c) => c.length === 7)).toBe(true)
    expect(grid[6][6].iso).toBe(SUNDAY) // Sunday is the last row
    expect(grid[0][0].iso).toBe(day(SUNDAY, -48))
  })

  it('marks done, missed, off and future days', () => {
    const grid = buildHeatmap({
      logs: [SUNDAY, day(SUNDAY, -2)],
      targetDays: weekdays,
      today: SUNDAY,
    })
    const last = grid[6]
    expect(last[6].status).toBe('off') // Sunday not scheduled
    expect(last[5].status).toBe('off') // Saturday not scheduled
    expect(last[4].iso).toBe(day(SUNDAY, -2)) // Friday
    expect(last[4].status).toBe('done')
    expect(grid.flat().filter((d) => d.status === 'future')).toHaveLength(0)
    // The Sunday stamp is stored but Sunday is not scheduled, so it is not shown.
    expect(grid.flat().filter((d) => d.status === 'done')).toHaveLength(1)
    expect(grid.flat().filter((d) => d.status === 'missed').length).toBeGreaterThan(0)
  })

  it('never marks days after today', () => {
    const wednesday = '2026-03-11'
    const grid = buildHeatmap({ logs: [], targetDays: [1, 2, 3, 4, 5, 6, 7], today: wednesday })
    const future = grid.flat().filter((d) => d.status === 'future')
    expect(future).toHaveLength(4) // Thu, Fri, Sat, Sun
    expect(grid[6][2].status).toBe('missed') // today, not yet stamped
    expect(grid[6][2].iso).toBe(wednesday)
  })

  it('supports a custom number of weeks', () => {
    const grid = buildHeatmap({ logs: [], targetDays: [1], today: SUNDAY, weeks: 4 })
    expect(grid).toHaveLength(4)
  })
})
