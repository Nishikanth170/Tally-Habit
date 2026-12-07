/** A very small history-API router: no dependencies, no full reloads. */

const ROUTE_EVENT = 'tally:route'

export function navigate(path, { replace = false } = {}) {
  const target = path.startsWith('/') ? path : `/${path}`
  if (target === window.location.pathname + window.location.search) return
  if (replace) window.history.replaceState({}, '', target)
  else window.history.pushState({}, '', target)
  window.dispatchEvent(new Event(ROUTE_EVENT))
}

export function currentPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/'
}

/**
 * @param {(path: string) => void} onChange called on every navigation
 * @returns {() => void} teardown
 */
export function startRouter(onChange) {
  const handle = () => onChange(currentPath())

  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

    const anchor = event.target.closest('a')
    if (!anchor || anchor.target || anchor.hasAttribute('download')) return

    const href = anchor.getAttribute('href')
    if (!href || !href.startsWith('/') || href.startsWith('//')) return

    const url = new URL(href, window.location.origin)
    if (url.origin !== window.location.origin) return

    event.preventDefault()
    navigate(url.pathname + url.search + url.hash)
  }

  window.addEventListener('popstate', handle)
  window.addEventListener(ROUTE_EVENT, handle)
  document.addEventListener('click', onClick)

  return () => {
    window.removeEventListener('popstate', handle)
    window.removeEventListener(ROUTE_EVENT, handle)
    document.removeEventListener('click', onClick)
  }
}
