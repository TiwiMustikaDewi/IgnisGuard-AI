import { useEffect, useMemo, useRef } from 'react'
import { gsap, ScrollTrigger, prefersReducedMotion } from '../../utils/gsapSetup'

function parseIndonesianMetric(rawValue) {
  const str = String(rawValue ?? '').trim()
  const match = str.match(/^([+-]?\d+(?:\.\d{3})*(?:,\d+)?)(.*)$/)
  if (!match) return null

  const numText = match[1]
  const suffix = match[2] || ''
  const decimals = numText.includes(',') ? numText.split(',')[1].length : 0
  const numeric = Number(numText.replace(/\./g, '').replace(',', '.'))

  if (!Number.isFinite(numeric)) return null
  return { numeric, decimals, suffix, hadPlus: numText.startsWith('+') }
}

function formatWithLocale(value, decimals, hadPlus) {
  const formatted = value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  return hadPlus && value > 0 && !formatted.startsWith('+')
    ? `+${formatted}`
    : formatted
}

export default function CountUpText({ value, duration = 0.9, className = '' }) {
  const spanRef = useRef(null)
  const prevValueRef = useRef(0)
  const hasAnimatedRef = useRef(false)

  const parsed = useMemo(() => parseIndonesianMetric(value), [value])

  useEffect(() => {
    const el = spanRef.current
    if (!el) return undefined

    if (!parsed || prefersReducedMotion()) {
      el.textContent = String(value ?? 'Tidak Tersedia')
      if (parsed) prevValueRef.current = parsed.numeric
      return undefined
    }

    const { numeric, decimals, suffix, hadPlus } = parsed
    const startVal = hasAnimatedRef.current ? prevValueRef.current : 0
    const counter = { val: startVal }

    const ctx = gsap.context(() => {
      const tweenConfig = {
        val: numeric,
        duration,
        ease: 'power2.out',
        onUpdate: () => {
          if (spanRef.current) {
            spanRef.current.textContent = `${formatWithLocale(counter.val, decimals, hadPlus)}${suffix}`
          }
        },
        onComplete: () => {
          prevValueRef.current = numeric
          hasAnimatedRef.current = true
          if (spanRef.current) {
            spanRef.current.textContent = String(value)
          }
        },
      }

      if (!hasAnimatedRef.current) {
        el.textContent = `${formatWithLocale(startVal, decimals, hadPlus)}${suffix}`
        const rect = el.getBoundingClientRect()
        if (rect.top < window.innerHeight * 0.98) {
          gsap.to(counter, tweenConfig)
        } else {
          ScrollTrigger.create({
            trigger: el,
            start: 'top 96%',
            once: true,
            onEnter: () => {
              gsap.to(counter, tweenConfig)
            },
          })
        }
      } else {
        gsap.to(counter, { ...tweenConfig, duration: Math.min(0.65, duration) })
      }
    }, spanRef)

    return () => ctx.revert()
  }, [value, parsed, duration])

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {String(value ?? 'Tidak Tersedia')}
    </span>
  )
}
