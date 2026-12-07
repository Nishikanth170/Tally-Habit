/**
 * Surface behaviour for the glass layer: a light that follows the pointer
 * across frosted panels, a page-wide scroll progress hairline, and section
 * reveals for each route.
 */
import { prefersReducedMotion, revealOnScroll } from './motion.js'

const GLASS = [
  '.habit',
  '.settings-block',
  '.add-form',
  '.empty',
  '.auth-panel',
  '.landing-step',
  '.landing-grid',
  '.dialog',
  '.toast',
].join(',')

/**
 * Panels get `--mx`/`--my` (percentages) from the pointer so the CSS sheen can
 * sit under the cursor. One delegated listener for the whole document, which
 * keeps working when rows are re-rendered.
 */
export function bindGlassPointer() {
  if (bindGlassPointer.done || typeof document === 'undefined') return
  bindGlassPointer.done = true

  let last = null
  let frame = 0

  const paint = () => {
    frame = 0
    const event = last
    const panel = event?.target instanceof Element ? event.target.closest(GLASS) : null
    if (!panel) return
    const rect = panel.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    panel.style.setProperty('--mx', `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`)
    panel.style.setProperty('--my', `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`)
  }

  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return
      last = event
      if (frame) return
      frame = window.requestAnimationFrame(paint)
    },
    { passive: true },
  )
}

/** A 2px accent hairline that fills as the page scrolls. */
export function initScrollProgress() {
  if (typeof document === 'undefined' || document.querySelector('.scroll-progress')) return () => {}

  const fill = document.createElement('span')
  const bar = document.createElement('div')
  bar.className = 'scroll-progress'
  bar.setAttribute('aria-hidden', 'true')
  bar.append(fill)
  document.body.append(bar)

  let frame = 0

  const update = () => {
    frame = 0
    const max = document.documentElement.scrollHeight - window.innerHeight
    const progress = max > 8 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    fill.style.transform = `scaleX(${progress.toFixed(4)})`
    bar.classList.toggle('is-visible', progress > 0.004)
  }

  const onScroll = () => {
    if (frame) return
    frame = window.requestAnimationFrame(update)
  }

  update()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })

  return () => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
    bar.remove()
  }
}

/**
 * Reveal a route's top-level sections as they come into view. The containers
 * survive list re-renders, so a stamp never replays the animation. A short
 * safety timer guarantees nothing stays hidden if the observer never fires.
 */
export function revealSections(host) {
  const page = host?.querySelector?.('.page') || host?.firstElementChild
  if (!page) return () => {}

  const sections = [...page.children].filter(
    (el) => el.nodeType === 1 && !el.classList.contains('banner-slot') && !el.classList.contains('mode-switch'),
  )
  if (!sections.length) return () => {}

  sections.forEach((el) => el.setAttribute('data-reveal', ''))
  const stop = revealOnScroll(page, { stagger: 90 })
  const safety = window.setTimeout(() => {
    sections.forEach((el) => el.classList.add('is-revealed'))
  }, 1500)

  return () => {
    window.clearTimeout(safety)
    stop()
  }
}

/** True when the glass sheen should follow the pointer at all. */
export function glassMotionAllowed() {
  return !prefersReducedMotion()
}
