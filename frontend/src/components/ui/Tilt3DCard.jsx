import { useRef, useState } from 'react'

export default function Tilt3DCard({
  children,
  className = '',
  style,
  maxTilt = 4,
  glare = true,
  ...rest
}) {
  const ref = useRef(null)
  const [transform, setTransform] = useState(
    'perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)',
  )
  const [glarePos, setGlarePos] = useState({ x: 50, y: 20, opacity: 0 })

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const handleMove = (event) => {
    if (prefersReduced || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const rotateY = (px - 0.5) * (maxTilt * 2)
    const rotateX = (0.5 - py) * (maxTilt * 2)

    setTransform(
      `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.008, 1.008, 1.008)`,
    )
    if (glare) {
      setGlarePos({
        x: Math.round(px * 100),
        y: Math.round(py * 100),
        opacity: 1,
      })
    }
  }

  const handleLeave = () => {
    setTransform('perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)')
    if (glare) {
      setGlarePos((prev) => ({ ...prev, opacity: 0 }))
    }
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative transition-transform duration-200 ease-out will-change-transform ${className}`}
      style={{ transform, ...style }}
      {...rest}
    >
      {glare && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: glarePos.opacity,
            background: `radial-gradient(360px circle at ${glarePos.x}% ${glarePos.y}%, rgba(255, 255, 255, 0.14), transparent 65%)`,
          }}
        />
      )}
      <div className="relative z-0 h-full">{children}</div>
    </div>
  )
}
