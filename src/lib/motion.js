/**
 * Scroll reveals and parallax. Everything here folds away for reduced motion,
 * unless the Appearance setting (or ?motion=1) has opted in, which sets
 * data-motion="force" on <html> and lifts the CSS overrides too.
 */

export function prefersReducedMotion() {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'force') {
    return false
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * Reveal `[data-reveal]` elements as they scroll into view, with a small
 * stagger so a group arrives as a sequence rather than all at once.
 */
export function revealOnScroll(root, { stagger = 70 } = {}) {
  const targets = [...root.querySelectorAll('[data-reveal]')]
  if (!targets.length) return () => {}

  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-revealed'))
    return () => {}
  }

  targets.forEach((el, index) => {
    el.style.setProperty('--reveal-delay', `${Math.min(index, 6) * stagger}ms`)
    el.classList.add('will-reveal')
  })

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-revealed')
        observer.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
  )

  targets.forEach((el) => observer.observe(el))
  return () => observer.disconnect()
}

/**
 * Move an element a little against the scroll. Capped so it never drifts far
 * and switched off entirely for reduced motion.
 */
export function parallax(element, { factor = 0.06, limit = 42 } = {}) {
  if (!element || prefersReducedMotion()) return () => {}

  let frame = 0

  const update = () => {
    frame = 0
    const offset = Math.max(-limit, Math.min(limit, window.scrollY * -factor))
    element.style.setProperty('--parallax-y', `${offset.toFixed(2)}px`)
  }

  const onScroll = () => {
    if (frame) return
    frame = window.requestAnimationFrame(update)
  }

  update()
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
    if (frame) window.cancelAnimationFrame(frame)
  }
}
