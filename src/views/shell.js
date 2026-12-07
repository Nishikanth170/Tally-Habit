/** Signed-in chrome: wordmark, page nav, account chip. Swapped content below. */
import { h } from '../lib/dom.js'

const PAGES = [
  { path: '/today', label: 'Today' },
  { path: '/habits', label: 'Habits' },
  { path: '/insights', label: 'Insights' },
  { path: '/settings', label: 'Settings' },
]

export function createShell({ email, activePath }) {
  const links = PAGES.map((page) =>
    h(
      'a',
      {
        class: `nav-link${page.path === activePath ? ' is-active' : ''}`,
        href: page.path,
        'aria-current': page.path === activePath ? 'page' : null,
      },
      page.label,
    ),
  )

  const slot = h('div', { class: 'page-slot' })

  const el = h(
    'div',
    { class: 'app' },
    h(
      'header',
      { class: 'topbar' },
      h(
        'a',
        { class: 'wordmark', href: '/today', 'aria-label': 'Tally, today' },
        'Tally',
        h('span', { class: 'wordmark-dot', 'aria-hidden': 'true' }, '.'),
      ),
      h('nav', { class: 'main-nav', 'aria-label': 'Pages' }, ...links),
      h(
        'div',
        { class: 'topbar-right' },
        h('span', { class: 'topbar-email', title: email }, email),
      ),
    ),
    slot,
  )

  function setActive(path) {
    for (const link of links) {
      const isActive = link.getAttribute('href') === path
      link.classList.toggle('is-active', isActive)
      if (isActive) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
  }

  function setContent(node) {
    slot.replaceChildren(node)
  }

  // A slightly heavier topbar once the page has moved under it.
  const onScroll = () => {
    const scrolled = window.scrollY > 6
    el.querySelector('.topbar')?.classList.toggle('is-scrolled', scrolled)
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })

  return {
    el,
    slot,
    setActive,
    setContent,
    destroy: () => {
      window.removeEventListener('scroll', onScroll)
      el.remove()
    },
  }
}
