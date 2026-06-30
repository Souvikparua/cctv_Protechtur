'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Lenis from 'lenis'

// Dashboard / portal shells (admin, dealer, district, BPO) render a fixed
// header + sidebar with their own internal scroll container
// (h-screen + overflow-hidden wrapping an inner overflow-y-auto area). A global
// Lenis instance hijacks wheel/touch events on the window — which has nothing to
// scroll on those pages — so the inner container never scrolls. Use native
// scrolling on those routes and keep Lenis smooth scrolling for the public site.
const NATIVE_SCROLL_PREFIXES = ['/admin', '/dealer', '/district-portal', '/bpo-portal']

export function SmoothScroll() {
  const pathname = usePathname()

  useEffect(() => {
    const path = pathname || ''
    const useNativeScroll = NATIVE_SCROLL_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`)
    )
    if (useNativeScroll) return

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
      infinite: false,
    })

    let rafId = 0
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [pathname])

  return null
}
