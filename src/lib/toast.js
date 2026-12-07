import { h } from './dom.js'

let host = null

function ensureHost() {
  if (host && host.isConnected) return host
  host = h('div', { class: 'toasts', role: 'region', 'aria-label': 'Notifications' })
  document.body.append(host)
  return host
}

/**
 * @param {string} message
 * @param {{ tone?: 'success' | 'error' | 'info', duration?: number }} [options]
 */
export function toast(message, options = {}) {
  const { tone = 'success', duration = 4200 } = options
  const region = ensureHost()

  const node = h(
    'div',
    {
      class: `toast toast--${tone}`,
      role: tone === 'error' ? 'alert' : 'status',
    },
    h('span', { class: 'toast-text' }, message),
    h(
      'button',
      {
        class: 'toast-close',
        type: 'button',
        'aria-label': 'Dismiss notification',
        onclick: () => dismiss(node),
      },
      '×',
    ),
  )

  region.append(node)
  // Let the element paint before the entrance transition.
  requestAnimationFrame(() => node.classList.add('is-in'))

  let timer = setTimeout(() => dismiss(node), duration)
  node.addEventListener('mouseenter', () => clearTimeout(timer))
  node.addEventListener('mouseleave', () => {
    timer = setTimeout(() => dismiss(node), 1600)
  })

  return () => dismiss(node)
}

function dismiss(node) {
  if (!node.isConnected || node.classList.contains('is-out')) return
  node.classList.add('is-out')
  node.addEventListener('transitionend', () => node.remove(), { once: true })
  setTimeout(() => node.remove(), 400)
}
