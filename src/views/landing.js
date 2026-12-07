/** First-open page: what Tally is, and the three ways in. */
import { h } from '../lib/dom.js'
import { createSocialButtons } from '../components/social-auth.js'
import { parallax, revealOnScroll } from '../lib/motion.js'

export function mountLanding(root) {
  const errorBox = h('p', { class: 'field-error', role: 'alert' })

  const social = createSocialButtons({
    label: 'Continue',
    onError: (message) => {
      errorBox.textContent = message
    },
  })

  // A quiet sample of the heatmap motif, not a live widget: a 7x7 grid with a
  // believable scattering of rest days and missed days.
  const gaps = new Set([5, 6, 12, 19, 20, 27, 33, 40, 41, 47])
  const faint = new Set([28, 29, 30, 35, 36, 37, 42, 43, 44])
  const dots = []
  for (let i = 0; i < 49; i += 1) {
    const state = gaps.has(i) ? '' : faint.has(i) ? ' is-faint' : ' is-filled'
    dots.push(
      h('span', {
        class: `landing-dot${state}`,
        style: { '--dot-delay': `${i * 11}ms` },
        'aria-hidden': 'true',
      }),
    )
  }

  const el = h(
    'main',
    { class: 'landing' },
    h(
      'header',
      { class: 'landing-head' },
      h('p', { class: 'wordmark' }, 'Tally', h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.')),
      h(
        'div',
        { class: 'landing-actions' },
        h('a', { class: 'link-btn', href: '/login' }, 'Sign in'),
        h('a', { class: 'btn btn-primary btn-sm', href: '/signup' }, 'Start a ledger'),
      ),
    ),
    h(
      'section',
      { class: 'landing-hero', 'aria-labelledby': 'landing-title' },
      h(
        'div',
        { class: 'landing-copy' },
        h('h1', { class: 'landing-title', id: 'landing-title' }, 'A small mark, made again tomorrow.'),
        h(
          'p',
          { class: 'landing-lead', 'data-reveal': '' },
          'Tally is a habit ledger. One page a day, one stamp per habit, and the streak takes care of itself. No confetti, no guilt — just the record.',
        ),
        h(
          'div',
          { class: 'landing-signin', 'data-reveal': '' },
          social.el,
          h('div', { class: 'or-rule', role: 'presentation' }, h('span', {}, 'or')),
          h(
            'a',
            { class: 'btn btn-outline btn-block', href: '/login' },
            h('span', {}, 'Continue with email'),
          ),
          errorBox,
        ),
        h(
          'p',
          { class: 'landing-foot' },
          'Google and Apple sign-in need one-time setup in Supabase. See the README.',
        ),
      ),
      h(
        'div',
        { class: 'landing-art', 'aria-hidden': 'true', 'data-reveal': '' },
        h('div', { class: 'landing-grid' }, ...dots),
        h(
          'div',
          { class: 'landing-caption' },
          h('span', { class: 'landing-streak' }, '12'),
          h('span', {}, 'days, and counting'),
        ),
      ),
    ),
    h(
      'section',
      { class: 'landing-steps', 'aria-label': 'How it works' },
      h(
        'div',
        { class: 'landing-step', 'data-reveal': '' },
        h('h2', {}, 'Name the action'),
        h('p', {}, 'Twenty pages. Five minutes. Something you could do before lunch.'),
      ),
      h(
        'div',
        { class: 'landing-step', 'data-reveal': '' },
        h('h2', {}, 'Stamp the day'),
        h('p', {}, 'One press. The row fills, the count moves, the grid remembers.'),
      ),
      h(
        'div',
        { class: 'landing-step', 'data-reveal': '' },
        h('h2', {}, 'Keep the record'),
        h('p', {}, 'Streaks, a seven-week heatmap, and notes on the days worth remembering.'),
      ),
    ),
  )

  root.append(el)

  const stopReveals = revealOnScroll(el, { stagger: 80 })
  const stopParallax = parallax(el.querySelector('.landing-art'))

  return () => {
    stopReveals()
    stopParallax()
    el.remove()
  }
}
