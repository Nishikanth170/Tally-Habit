/** One ledger line: stamp, name, streak, and everything that opens below it. */
import { h, icon } from '../lib/dom.js'
import { computeHabitStats, isScheduled } from '../lib/streaks.js'
import { formatDateLong, formatWeekdayList, parseDate } from '../lib/dates.js'
import { formatTimeLabel } from '../lib/reminders.js'
import { createHeatmap } from './heatmap.js'
import { createColorField, createWeekdayField } from './fields.js'

export function createHabitRow({
  habit,
  logMap,
  today,
  expanded,
  editing,
  archived,
  canMoveUp,
  canMoveDown,
  related = [],
  onToggle,
  onExpand,
  onEdit,
  onSave,
  onCancelEdit,
  onArchive,
  onDelete,
  onNote,
  onMove,
  onAddSuggested,
}) {
  const logDates = [...logMap.keys()]
  const stats = computeHabitStats({
    logs: logDates,
    targetDays: habit.target_days,
    startDate: habit.created_at,
    today,
  })
  const doneToday = logMap.has(today)
  const scheduledToday = isScheduled(today, habit.target_days)
  const note = logMap.get(today) || ''
  const detailId = `detail-${habit.id}`
  const hasReminder = Boolean(habit.reminder_enabled && habit.reminder_time)

  const row = h('li', {
    class: `habit${expanded ? ' is-open' : ''}`,
    dataset: { id: habit.id },
    draggable: !archived,
    style: { '--habit-color': habit.color },
  })

  /* ------------------------------------------------------------------ stamp */
  const stamp = h(
    'button',
    {
      type: 'button',
      class: 'stamp',
      'aria-pressed': String(doneToday),
      'aria-label': doneToday
        ? `Mark ${habit.name} as not done for today`
        : `Mark ${habit.name} as done for today`,
      dataset: { focusKey: `stamp:${habit.id}` },
      onclick: () => onToggle(habit),
    },
    icon('check'),
  )

  /* ------------------------------------------------------------- main line */
  const nameButton = h(
    'button',
    {
      type: 'button',
      class: 'habit-name',
      'aria-expanded': String(expanded),
      'aria-controls': detailId,
      dataset: { focusKey: `name:${habit.id}` },
      onclick: () => onExpand(habit),
    },
    h('span', { class: 'habit-title' }, habit.name),
    h(
      'span',
      { class: 'habit-meta' },
      formatWeekdayList(habit.target_days),
      archived ? ' · archived' : '',
      !archived && !scheduledToday ? ' · rest day' : '',
      !archived && hasReminder ? ` · ${formatTimeLabel(habit.reminder_time)}` : '',
      note ? h('span', { class: 'habit-meta-note' }, ' · has a note') : '',
    ),
  )

  const streak = h(
    'span',
    { class: `streak${stats.current === 0 ? ' streak--empty' : ''}` },
    h('span', { class: 'streak-num' }, String(stats.current)),
    h('span', { class: 'streak-label' }, stats.current === 1 ? 'day' : 'days'),
  )

  const grip = h(
    'button',
    {
      type: 'button',
      class: 'grip',
      'aria-label': `Reorder ${habit.name}. Press the up or down arrow key to move it.`,
      dataset: { focusKey: `grip:${habit.id}` },
      draggable: false,
      onkeydown: (event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          onMove(habit, -1)
        } else if (event.key === 'ArrowDown') {
          event.preventDefault()
          onMove(habit, 1)
        }
      },
    },
    icon('grip'),
  )

  row.append(
    h(
      'div',
      { class: 'habit-main' },
      archived ? h('span', { class: 'stamp-spacer', 'aria-hidden': 'true' }) : stamp,
      nameButton,
      archived ? null : streak,
      archived ? null : grip,
    ),
  )

  /* ---------------------------------------------------------------- detail */
  const detail = h('div', { class: 'habit-detail', id: detailId, hidden: !expanded })
  row.append(detail)

  if (expanded) detail.append(editing ? buildEditForm() : buildView())

  /* ------------------------------------------------------------------ view */
  function buildView() {
    const noteButton = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-quiet btn-sm',
        disabled: !doneToday,
        'aria-describedby': doneToday ? null : `note-hint-${habit.id}`,
        onclick: () => onNote(habit, note),
      },
      icon('note'),
      note ? 'Edit today’s note' : 'Add a note',
    )

    return h(
      'div',
      { class: 'detail-inner' },
      h(
        'div',
        { class: 'stats' },
        stat('Current streak', stats.current === 1 ? '1 day' : `${stats.current} days`),
        stat('Longest', stats.longest === 1 ? '1 day' : `${stats.longest} days`),
        stat(
          `Last ${stats.windowDays} days`,
          `${Math.round(stats.completionRate * 100)}%`,
          `${stats.completedDays}/${stats.scheduledDays} scheduled`,
        ),
      ),
      createHeatmap({
        logs: logDates,
        targetDays: habit.target_days,
        today,
        habitName: habit.name,
        weeks: 7,
      }),
      hasReminder
        ? h(
            'p',
            { class: 'detail-reminder' },
            icon('bell'),
            `Reminder at ${formatTimeLabel(habit.reminder_time)}, while a Tally tab is open.`,
          )
        : null,
      h(
        'div',
        { class: 'detail-note' },
        noteButton,
        note ? h('p', { class: 'detail-note-text' }, note) : null,
        !doneToday
          ? h(
              'p',
              { class: 'hint', id: `note-hint-${habit.id}` },
              'Stamp today first, then you can leave a note on it.',
            )
          : null,
      ),
      !archived && related.length
        ? h(
            'div',
            { class: 'pairs-inline' },
            h('p', { class: 'label' }, 'Pairs well with'),
            h(
              'div',
              { class: 'chip-row' },
              ...related.map((suggestion) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'chip chip--add',
                    style: { '--chip-color': suggestion.color },
                    onclick: () => onAddSuggested?.(suggestion),
                  },
                  icon('plus'),
                  suggestion.name,
                ),
              ),
            ),
          )
        : null,
      h(
        'div',
        { class: 'detail-actions' },
        h(
          'button',
          { type: 'button', class: 'btn btn-quiet btn-sm', onclick: () => onEdit(habit) },
          icon('pencil'),
          'Edit',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-sm',
            disabled: !canMoveUp || archived,
            onclick: () => onMove(habit, -1),
          },
          'Move up',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-sm',
            disabled: !canMoveDown || archived,
            onclick: () => onMove(habit, 1),
          },
          'Move down',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-sm',
            onclick: () => onArchive(habit, !archived),
          },
          icon('archive'),
          archived ? 'Restore' : 'Archive',
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-sm btn-danger-quiet',
            onclick: () => onDelete(habit),
          },
          icon('trash'),
          'Delete',
        ),
      ),
      h(
        'p',
        { class: 'detail-foot' },
        `Created ${formatDateLong(parseDate(habit.created_at)).replace(/^./, (c) => c.toLowerCase())}`,
      ),
    )
  }

  /* ------------------------------------------------------------------ edit */
  function buildEditForm() {
    const colorField = createColorField({ value: habit.color, idPrefix: `habit-${habit.id}` })
    const dayField = createWeekdayField({ value: habit.target_days, legend: 'Days it counts' })
    const errorBox = h('p', { class: 'field-error', role: 'alert' })

    const nameInput = h('input', {
      class: 'input',
      type: 'text',
      id: `name-${habit.id}`,
      maxlength: 60,
      required: true,
      autocomplete: 'off',
    })
    nameInput.value = habit.name

    const reminderToggle = h('input', {
      type: 'checkbox',
      class: 'switch-input',
      id: `reminder-${habit.id}`,
    })
    reminderToggle.checked = Boolean(habit.reminder_enabled)

    const timeInput = h('input', {
      type: 'time',
      class: 'input input--time',
      id: `reminder-time-${habit.id}`,
      'aria-label': 'Reminder time',
    })
    timeInput.value = habit.reminder_time || '20:00'
    timeInput.disabled = !reminderToggle.checked
    reminderToggle.addEventListener('change', () => {
      timeInput.disabled = !reminderToggle.checked
    })

    const form = h(
      'form',
      {
        class: 'detail-inner edit-form',
        onsubmit: (event) => {
          event.preventDefault()
          const name = nameInput.value.trim()
          errorBox.textContent = ''
          if (!name) {
            errorBox.textContent = 'Give the habit a name.'
            nameInput.focus()
            return
          }
          if (name.length > 60) {
            errorBox.textContent = 'Keep the name under 60 characters.'
            nameInput.focus()
            return
          }
          if (!dayField.isValid()) {
            errorBox.textContent = 'Pick at least one day.'
            return
          }
          const reminderEnabled = reminderToggle.checked
          if (reminderEnabled && !timeInput.value) {
            errorBox.textContent = 'Choose a time for the reminder.'
            timeInput.focus()
            return
          }
          onSave(habit, {
            name,
            color: colorField.get(),
            targetDays: dayField.get(),
            reminderEnabled,
            reminderTime: reminderEnabled ? timeInput.value : null,
          })
        },
      },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'label', for: `name-${habit.id}` }, 'Name'),
        nameInput,
      ),
      colorField.el,
      dayField.el,
      h(
        'div',
        { class: 'reminder-field' },
        h(
          'label',
          { class: 'switch', for: `reminder-${habit.id}` },
          reminderToggle,
          h('span', {}, 'Remind me'),
        ),
        timeInput,
      ),
      errorBox,
      h(
        'div',
        { class: 'detail-actions' },
        h('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Save changes'),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-quiet btn-sm',
            onclick: () => onCancelEdit(habit),
          },
          'Cancel',
        ),
      ),
    )

    queueMicrotask(() => nameInput.focus({ preventScroll: true }))
    return form
  }

  return row
}

function stat(label, value, sub) {
  return h(
    'div',
    { class: 'stat' },
    h('span', { class: 'stat-label' }, label),
    h('span', { class: 'stat-value' }, value),
    sub ? h('span', { class: 'stat-sub' }, sub) : null,
  )
}
