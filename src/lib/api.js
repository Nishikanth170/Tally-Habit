/**
 * Every database call lives here. Views never import the Supabase client,
 * so error handling and the shape of the data stay in one place.
 */
import { supabase } from './supabase.js'

const PAGE_SIZE = 1000
const TIMEOUT_MS = 12000

function offline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * A fetch against an unreachable host can stay pending for a long time while the
 * browser retries the connection. Never let the UI shimmer forever: give every
 * request a budget and fail with something a person can act on.
 */
function withTimeout(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          offline()
            ? 'You are offline. Reconnect and try again — nothing was saved.'
            : 'The server took too long to answer. Check your connection and try again.',
        ),
      )
    }, TIMEOUT_MS)

    Promise.resolve(request).then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/** Turn a PostgREST error into something worth showing a person. */
function fail(error, fallback) {
  if (offline()) {
    throw new Error('You are offline. Reconnect and try again — nothing was saved.')
  }
  const message = error?.message || ''
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    throw new Error('We could not reach the server. Check your connection and try again.')
  }
  if (/jwt|session|refresh token/i.test(message)) {
    throw new Error('Your session has expired. Sign in again to continue.')
  }
  if (/row-level security|permission denied/i.test(message)) {
    throw new Error('That change was not allowed for your account.')
  }
  throw new Error(fallback || message || 'Something went wrong. Please try again.')
}

async function requireUserId() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw new Error('We could not confirm your session. Refresh the page and try again.')
  const id = data.session?.user?.id
  if (!id) throw new Error('Your session has ended. Sign in again to continue.')
  return id
}

/* ------------------------------------------------------------------ habits */

export async function listHabits() {
  const { data, error } = await withTimeout(
    supabase
      .from('habits')
      .select('*')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
  )
  if (error) throw fail(error, 'Could not load your habits.')
  return data ?? []
}

export async function createHabit({
  name,
  color,
  targetDays,
  position,
  reminderEnabled = false,
  reminderTime = null,
}) {
  const user_id = await requireUserId()
  const { data, error } = await withTimeout(
    supabase
      .from('habits')
      .insert({
        user_id,
        name: name.trim(),
        color,
        target_days: targetDays,
        position,
        reminder_enabled: reminderEnabled,
        reminder_time: reminderEnabled ? reminderTime : null,
      })
      .select()
      .single(),
  )
  if (error) throw fail(error, 'Could not create that habit.')
  return data
}

export async function updateHabit(id, patch) {
  const payload = {}
  if (typeof patch.name === 'string') payload.name = patch.name.trim()
  if (typeof patch.color === 'string') payload.color = patch.color
  if (Array.isArray(patch.targetDays)) payload.target_days = patch.targetDays
  if (typeof patch.archived === 'boolean') payload.archived = patch.archived
  if (typeof patch.position === 'number') payload.position = patch.position
  if (typeof patch.reminderEnabled === 'boolean') payload.reminder_enabled = patch.reminderEnabled
  if ('reminderTime' in patch) payload.reminder_time = patch.reminderTime || null
  if (Object.keys(payload).length === 0) return null

  const { data, error } = await withTimeout(
    supabase.from('habits').update(payload).eq('id', id).select().single(),
  )
  if (error) throw fail(error, 'Could not save that change.')
  return data
}

export async function deleteHabit(id) {
  const { error } = await withTimeout(supabase.from('habits').delete().eq('id', id))
  if (error) throw fail(error, 'Could not delete that habit.')
}

/** Persist drag-to-reorder: one small update per row. */
export async function reorderHabits(items) {
  const results = await Promise.all(
    items.map(({ id, position }) =>
      withTimeout(supabase.from('habits').update({ position }).eq('id', id).select('id')),
    ),
  )
  const failed = results.find((r) => r.error)
  if (failed) throw fail(failed.error, 'Could not save the new order.')
}

/* -------------------------------------------------------------------- logs */

/** All logs from `sinceISO` onward, paginated past Supabase's 1000-row cap. */
export async function listLogs(sinceISO) {
  const rows = []
  for (let from = 0; from < 50000; from += PAGE_SIZE) {
    const { data, error } = await withTimeout(
      supabase
        .from('habit_logs')
        .select('habit_id, log_date, note')
        .gte('log_date', sinceISO)
        .order('log_date', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1),
    )
    if (error) throw fail(error, 'Could not load your history.')
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) break
  }
  return rows
}

/** Mark a habit done for a day. Safe to call twice thanks to the unique key. */
export async function addLog({ habitId, dateISO, note = null }) {
  const user_id = await requireUserId()
  const { data, error } = await withTimeout(
    supabase
      .from('habit_logs')
      .upsert(
        { habit_id: habitId, user_id, log_date: dateISO, note },
        { onConflict: 'habit_id,log_date' },
      )
      .select()
      .single(),
  )
  if (error) throw fail(error, 'Could not mark that day done.')
  return data
}

export async function removeLog({ habitId, dateISO }) {
  const { error } = await withTimeout(
    supabase.from('habit_logs').delete().eq('habit_id', habitId).eq('log_date', dateISO),
  )
  if (error) throw fail(error, 'Could not clear that day.')
}

export async function setLogNote({ habitId, dateISO, note }) {
  const user_id = await requireUserId()
  const trimmed = note.trim()
  const { data, error } = await withTimeout(
    supabase
      .from('habit_logs')
      .upsert(
        { habit_id: habitId, user_id, log_date: dateISO, note: trimmed || null },
        { onConflict: 'habit_id,log_date' },
      )
      .select()
      .single(),
  )
  if (error) throw fail(error, 'Could not save that note.')
  return data
}
