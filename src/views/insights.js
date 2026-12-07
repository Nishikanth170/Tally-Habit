/** Insights: the whole record in one place. */
import { h } from '../lib/dom.js'
import { addDays, parseDate, toISODate } from '../lib/dates.js'
import { computeHabitStats } from '../lib/streaks.js'
import { createHeatmap } from '../components/heatmap.js'

export function mountInsights(root, { store }) {
  const today = store.get().today
  const el = h('main', { class: 'page' }, h('header', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Insights')))
  const body = h('div')
  el.append(body)
  root.append(el)

  const unsubscribe = store.subscribe(render)
  render()

  return () => {
    unsubscribe()
    el.remove()
  }

  function render() {
    const state = store.get()
    if (state.loading) {
      body.replaceChildren(h('p', { class: 'page-lead' }, 'Counting your days…'))
      return
    }

    const active = store.activeHabits()
    if (!active.length) {
      body.replaceChildren(
        h(
          'div',
          { class: 'empty' },
          h('h2', { class: 'empty-title' }, 'Nothing to measure yet'),
          h('p', { class: 'empty-copy' }, 'Add a habit and stamp a few days — the numbers follow.'),
          h('a', { class: 'btn btn-primary', href: '/today' }, 'Go to today'),
        ),
      )
      return
    }

    const rows = active.map((habit) => {
      const logs = [...store.logsOf(habit.id).keys()]
      const stats = computeHabitStats({
        logs,
        targetDays: habit.target_days,
        startDate: habit.created_at,
        today,
      })
      return { habit, logs, stats }
    })

    const best = rows.reduce((top, row) => (row.stats.current > (top?.stats.current ?? -1) ? row : top), null)
    const weekStart = toISODate(addDays(parseDate(today), -6))
    const stampedThisWeek = rows.reduce(
      (total, row) => total + row.logs.filter((iso) => iso >= weekStart && iso <= today).length,
      0,
    )
    const average =
      rows.reduce((total, row) => total + row.stats.completionRate, 0) / rows.length

    body.replaceChildren(
      h(
        'p',
        { class: 'page-lead' },
        'Streaks count scheduled days only. A rest day never breaks a run.',
      ),
      h(
        'div',
        { class: 'kpis' },
        kpi('Stamped this week', String(stampedThisWeek), 'across every habit'),
        kpi('Average completion', `${Math.round(average * 100)}%`, 'last 30 scheduled days'),
        kpi('Longest current run', best ? `${best.stats.current} days` : '0 days', best ? best.habit.name : '—'),
      ),
      h(
        'section',
        { class: 'insight-list', 'aria-label': 'Per-habit record' },
        ...rows.map((row) => insightRow(row)),
      ),
    )
  }

  function insightRow({ habit, logs, stats }) {
    const percent = Math.round(stats.completionRate * 100)
    return h(
      'article',
      { class: 'insight', style: { '--habit-color': habit.color } },
      h(
        'header',
        { class: 'insight-head' },
        h('h2', { class: 'insight-name' }, habit.name),
        h(
          'p',
          { class: 'insight-numbers' },
          h('span', {}, `${stats.current} day current`),
          h('span', { class: 'dot-sep', 'aria-hidden': 'true' }, '·'),
          h('span', {}, `${stats.longest} best`),
          h('span', { class: 'dot-sep', 'aria-hidden': 'true' }, '·'),
          h('span', {}, `${percent}% of ${stats.windowDays} days`),
        ),
      ),
      h(
        'div',
        { class: 'meter', role: 'img', 'aria-label': `${percent}% completion over the last ${stats.windowDays} days` },
        h('span', { class: 'meter-fill', style: { width: `${Math.max(percent, 1)}%` } }),
      ),
      createHeatmap({
        logs,
        targetDays: habit.target_days,
        today,
        habitName: habit.name,
        weeks: 7,
      }),
    )
  }

  function kpi(label, value, note) {
    return h(
      'div',
      { class: 'kpi' },
      h('span', { class: 'kpi-label' }, label),
      h('span', { class: 'kpi-value' }, value),
      h('span', { class: 'kpi-note' }, note),
    )
  }
}
