import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Sections on the public pages fade up gently the first time they scroll into view.
// The class is added by script, so with no script (or reduced motion) everything simply shows.
const TARGETS = 'main .section .wrap > *, main .page-head, main .section .grid > *'

export function useReveal() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('is-in')
        io.unobserve(e.target)
        pending.delete(e.target as HTMLElement)
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    // a jump (End key, a #link) can pass an element without it ever intersecting; show anything already above the fold
    const pending = new Set<HTMLElement>()
    let tick = 0
    const sweep = () => {
      tick = 0
      for (const el of pending) {
        if (el.getBoundingClientRect().top < window.innerHeight) { el.classList.add('is-in'); io.unobserve(el); pending.delete(el) }
      }
    }
    const onScroll = () => { if (!tick) tick = requestAnimationFrame(sweep) }
    window.addEventListener('scroll', onScroll, { passive: true })
    // wait a frame so a lazy page has rendered
    const raf = requestAnimationFrame(() => {
      const fold = window.innerHeight
      document.querySelectorAll<HTMLElement>(TARGETS).forEach((el, i) => {
        if (el.classList.contains('reveal')) return
        // what is already on screen stays put; only content below the fold animates in
        if (el.getBoundingClientRect().top < fold) return
        el.classList.add('reveal')
        el.style.setProperty('--reveal-delay', `${Math.min(i % 4, 3) * 60}ms`)
        io.observe(el)
        pending.add(el)
      })
    })
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(tick); window.removeEventListener('scroll', onScroll); io.disconnect() }
  }, [pathname])
}
