import { h } from '../lib/dom.js'

/** Shown when the Vite env vars are missing — never a white screen. */
export function mountConfigNotice(root) {
  const shell = h(
    'main',
    { class: 'auth' },
    h(
      'section',
      { class: 'auth-panel' },
      h(
        'header',
        { class: 'auth-head' },
        h('p', { class: 'wordmark' }, 'Tally', h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.')),
        h('h1', { class: 'auth-title' }, 'Connect a Supabase project'),
        h('p', { class: 'auth-lead' }, 'Two environment variables are missing, so there is nowhere to save your days yet.'),
      ),
      h(
        'ol',
        { class: 'steps' },
        h('li', {}, 'Copy ', h('code', {}, '.env.example'), ' to ', h('code', {}, '.env'), '.'),
        h(
          'li',
          {},
          'Paste your project URL into ',
          h('code', {}, 'VITE_SUPABASE_URL'),
          ' and the anon key into ',
          h('code', {}, 'VITE_SUPABASE_ANON_KEY'),
          '.',
        ),
        h('li', {}, 'Run the migration in ', h('code', {}, 'supabase/migrations/001_init.sql'), '.'),
        h('li', {}, 'Restart the dev server — Vite only reads ', h('code', {}, '.env'), ' at boot.'),
      ),
      h(
        'footer',
        { class: 'auth-foot' },
        h('p', {}, 'Both values live in Supabase → Project Settings → API. Use the anon key, never the service role key.'),
        h(
          'p',
          { class: 'auth-foot-actions' },
          h(
            'a',
            { class: 'btn btn-outline', href: '?demo=1' },
            'Preview the app with demo data',
          ),
        ),
      ),
    ),
  )
  root.append(shell)
  return () => shell.remove()
}
