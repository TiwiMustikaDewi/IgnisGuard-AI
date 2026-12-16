import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../../utils/gsapSetup'

export default function RevealSection({
  children,
  className = '',
  id,
  delay = 0,
  stagger = 0,
  style,
}) {
  const containerRef = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el || prefersReducedMotion()) return undefined

    const ctx = gsap.context(() => {
      const targets =
        stagger > 0 && el.children.length > 1 ? Array.from(el.children) : el

      const rect = el.getBoundingClientRect()
      const alreadyVisible = rect.top < window.innerHeight * 0.95

      gsap.fromTo(
        targets,
        { opacity: 0, y: 18, scale: 0.992 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.55,
          delay,
          stagger,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
          ...(alreadyVisible
            ? {}
            : {
                scrollTrigger: {
                  trigger: el,
                  start: 'top 92%',
                  once: true,
                },
              }),
        },
      )
      ScrollTrigger.refresh()
    }, containerRef)

    return () => ctx.revert()
  }, [delay, stagger])

  return (
    <div id={id} ref={containerRef} className={className} style={style}>
      {children}
    </div>
  )
}
