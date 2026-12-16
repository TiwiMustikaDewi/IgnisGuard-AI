import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../../utils/gsapSetup'

const TONES = {
  amber:
    'linear-gradient(90deg, rgba(254, 240, 138, 0.9) 0%, rgba(253, 186, 116, 0.72) 65%, rgba(234, 88, 12, 0.25) 100%)',
  red: 'linear-gradient(90deg, rgba(254, 202, 202, 0.92) 0%, rgba(252, 165, 165, 0.65) 65%, rgba(220, 38, 38, 0.22) 100%)',
  sky: 'linear-gradient(90deg, rgba(186, 230, 253, 0.92) 0%, rgba(125, 211, 252, 0.62) 65%, rgba(2, 132, 199, 0.2) 100%)',
  forest:
    'linear-gradient(90deg, rgba(187, 247, 208, 0.88) 0%, rgba(134, 239, 172, 0.58) 65%, rgba(22, 163, 74, 0.2) 100%)',
  indigo:
    'linear-gradient(90deg, rgba(224, 231, 255, 0.92) 0%, rgba(199, 210, 254, 0.7) 65%, rgba(79, 70, 229, 0.2) 100%)',
  duo: 'linear-gradient(90deg, rgba(254, 240, 138, 0.85) 0%, rgba(186, 230, 253, 0.78) 100%)',
}

export default function HighlighterWipe({
  children,
  tone = 'amber',
  delay = 0.08,
  className = '',
}) {
  const wrapRef = useRef(null)
  const markRef = useRef(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const mark = markRef.current
    if (!wrap || !mark) return undefined

    if (prefersReducedMotion()) {
      gsap.set(mark, { scaleX: 1 })
      return undefined
    }

    const ctx = gsap.context(() => {
      const rect = wrap.getBoundingClientRect()
      const alreadyVisible = rect.top < window.innerHeight * 0.95

      gsap.fromTo(
        mark,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.85,
          delay,
          ease: 'power3.out',
          ...(alreadyVisible
            ? {}
            : {
                scrollTrigger: {
                  trigger: wrap,
                  start: 'top 94%',
                  once: true,
                },
              }),
        },
      )
      ScrollTrigger.refresh()
    }, wrapRef)

    return () => ctx.revert()
  }, [delay])

  return (
    <span ref={wrapRef} className={`relative inline-block px-1.5 ${className}`}>
      <span
        ref={markRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0.5 top-[14%] z-0 origin-left rounded-lg"
        style={{ background: TONES[tone] || TONES.amber }}
      />
      <span className="relative z-10">{children}</span>
    </span>
  )
}
