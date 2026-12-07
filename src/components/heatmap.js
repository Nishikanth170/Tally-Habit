/** GitHub-style heatmap: 7 week columns, Monday → Sunday rows. */
import { h } from '../lib/dom.js'
import { buildHeatmap } from '../lib/streaks.js'
import { formatDateShort, parseDate, WEEKDAY_LABELS } from '../lib/dates.js'

export function createHeatmap({ logs, targetDays, today, weeks = 7, habitName }) {
  const columns = buildHeatmap({ logs, targetDays, today, weeks })

  const grid = h('div', {
    class: 'heatmap',
    role: 'img',
    'aria-label': `${weeks} week history for ${habitName}. ${summarise(columns)}`,
  })

  for (const column of columns) {
    for (const day of column) {
      grid.append(
        h('span', {
          class: `heatmap-cell heatmap-cell--${day.status}`,
          dataset: { status: day.status },
          title: `${formatDateShort(parseDate(day.iso))} — ${labelFor(day.status)}`,
          'aria-hidden': 'true',
        }),
      )
    }
  }

  const axis = h(
    'div',
    { class: 'heatmap-axis', 'aria-hidden': 'true' },
    ...WEEKDAY_LABELS.map((label, index) =>
      h(
        'span',
        { class: 'heatmap-axis-label' },
        index % 2 === 0 ? label : '',
      ),
    ),
  )

  return h(
    'figure',
    { class: 'heatmap-figure' },
    h('div', { class: 'heatmap-row' }, axis, grid),
    h(
      'figcaption',
      { class: 'heatmap-legend' },
      h('span', { class: 'legend-item' }, h('span', { class: 'heatmap-cell heatmap-cell--done' }), 'done'),
      h('span', { class: 'legend-item' }, h('span', { class: 'heatmap-cell heatmap-cell--missed' }), 'missed'),
      h('span', { class: 'legend-item' }, h('span', { class: 'heatmap-cell heatmap-cell--off' }), 'rest day'),
    ),
  )
}

function labelFor(status) {
  if (status === 'done') return 'done'
  if (status === 'missed') return 'missed'
  if (status === 'off') return 'rest day'
  return 'upcoming'
}

function summarise(columns) {
  let done = 0
  let scheduled = 0
  for (const day of columns.flat()) {
    if (day.status === 'done') done += 1
    if (day.status === 'done' || day.status === 'missed') scheduled += 1
  }
  return `${done} of ${scheduled} scheduled days stamped.`
}
