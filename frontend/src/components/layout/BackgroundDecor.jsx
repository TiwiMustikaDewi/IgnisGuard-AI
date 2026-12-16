import { useEffect, useRef } from 'react'

/**
 * Full-Viewport Ambient Wildfire & Rich Dark-Ember Gradient Background:
 * - Tidak hitam polos: memadukan gradasi obsidian hangat, merah tua (crimson), dan oranye bara
 * - Gelombang lidah api organik berlapis (burning flame waves) yang menyala lembut di cakrawala hutan
 * - Pendaran cahaya api dinamis & percikan bara terbang yang halus (tidak berlebihan, tetap elegan)
 */
export default function BackgroundDecor() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const embers = Array.from({ length: 56 }, (_, i) => {
      const depth = 0.3 + ((i * 37) % 100) / 140
      return {
        xRatio: ((i * 59 + 11) % 100) / 100,
        yRatio: ((i * 41 + 19) % 100) / 100,
        depth,
        speed: (0.028 + ((i * 13) % 10) * 0.005) * depth,
        swayAmp: 16 + (i % 6) * 6,
        swayFreq: 0.55 + (i % 5) * 0.18,
        phase: i * 1.41,
        radius: (1.1 + (i % 4) * 0.7) * depth,
        tone: i % 3,
      }
    })

    // Fungsi pembentuk profil lidah api organik multi-harmonik
    const flameProfile = (nx, t, speed, scaleFreq, seed) => {
      const w1 = Math.sin(nx * 6.5 * scaleFreq + t * speed + seed)
      const w2 = Math.sin(nx * 13.0 * scaleFreq - t * speed * 1.35 + seed * 1.7)
      const w3 = Math.sin(nx * 23.0 * scaleFreq + t * speed * 1.9 + seed * 2.3)
      const envelope = 0.65 + 0.35 * Math.sin(nx * Math.PI * 1.15 - 0.1)
      const raw = (w1 * 0.5 + w2 * 0.32 + w3 * 0.18 + 1) * 0.5
      // Bentuk puncak api meruncing lembut ke atas
      return Math.pow(Math.max(0, raw), 1.45) * envelope
    }

    const drawFlameLayer = (w, h, t, cfg) => {
      const steps = Math.max(72, Math.floor(w / 16))
      const baseY = h * cfg.baseYRatio
      const maxFlameH = h * cfg.maxHeightRatio

      ctx.beginPath()
      ctx.moveTo(0, h)
      ctx.lineTo(0, baseY)

      for (let i = 0; i <= steps; i += 1) {
        const nx = i / steps
        const x = nx * w
        const fh = flameProfile(nx, t, cfg.speed, cfg.freq, cfg.seed) * maxFlameH
        const y = baseY - fh
        ctx.lineTo(x, y)
      }

      ctx.lineTo(w, h)
      ctx.closePath()

      const grad = ctx.createLinearGradient(0, baseY - maxFlameH, 0, h)
      grad.addColorStop(0, cfg.colorTip)
      grad.addColorStop(0.42, cfg.colorMid)
      grad.addColorStop(1, cfg.colorBase)

      ctx.fillStyle = grad
      ctx.fill()
    }

    let rafId = 0
    const startTs = performance.now()

    const render = (now) => {
      const t = reducedMotion ? 1.5 : (now - startTs) / 1000
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = window.innerWidth
      const h = window.innerHeight

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // 1. Pendar napas cahaya api (flickering ambient firelight) di sisi bawah, kiri, dan kanan
      const flicker = 0.88 + Math.sin(t * 2.3) * 0.07 + Math.sin(t * 5.1) * 0.05

      const bottomFireGlow = ctx.createRadialGradient(
        w * 0.5,
        h * 1.02,
        10,
        w * 0.5,
        h * 0.96,
        Math.max(w * 0.78, 720),
      )
      bottomFireGlow.addColorStop(0, `rgba(249, 115, 22, ${(0.34 * flicker).toFixed(3)})`)
      bottomFireGlow.addColorStop(0.38, `rgba(220, 38, 38, ${(0.22 * flicker).toFixed(3)})`)
      bottomFireGlow.addColorStop(0.72, `rgba(154, 52, 18, ${(0.09 * flicker).toFixed(3)})`)
      bottomFireGlow.addColorStop(1, 'rgba(18, 10, 12, 0)')
      ctx.fillStyle = bottomFireGlow
      ctx.fillRect(0, 0, w, h)

      // 2. Tiga lapisan gelombang api menyala organik (halus & sinematik di balik kaca)
      ctx.save()
      ctx.globalCompositeOperation = 'screen'

      // Lapisan 1: Aura api merah crimson dalam
      drawFlameLayer(w, h, t, {
        baseYRatio: 0.96,
        maxHeightRatio: 0.24,
        speed: 1.35,
        freq: 0.9,
        seed: 0.4,
        colorTip: 'rgba(220, 38, 38, 0)',
        colorMid: `rgba(220, 38, 38, ${(0.22 * flicker).toFixed(3)})`,
        colorBase: `rgba(185, 28, 28, ${(0.38 * flicker).toFixed(3)})`,
      })

      // Lapisan 2: Lidah api utama oranye menyala
      drawFlameLayer(w, h, t, {
        baseYRatio: 0.975,
        maxHeightRatio: 0.18,
        speed: 2.05,
        freq: 1.25,
        seed: 2.1,
        colorTip: 'rgba(249, 115, 22, 0)',
        colorMid: `rgba(249, 115, 22, ${(0.25 * flicker).toFixed(3)})`,
        colorBase: `rgba(234, 88, 12, ${(0.42 * flicker).toFixed(3)})`,
      })

      // Lapisan 3: Inti api kuning-amber hangat di dekat garis pohon hutan
      drawFlameLayer(w, h, t, {
        baseYRatio: 0.99,
        maxHeightRatio: 0.115,
        speed: 2.85,
        freq: 1.65,
        seed: 4.3,
        colorTip: 'rgba(251, 191, 36, 0)',
        colorMid: `rgba(251, 191, 36, ${(0.18 * flicker).toFixed(3)})`,
        colorBase: `rgba(253, 224, 71, ${(0.30 * flicker).toFixed(3)})`,
      })

      // 3. Partikel percikan bara api (glowing embers) naik lembut dari puncak lidah api
      for (const p of embers) {
        const yNorm = 1 - ((p.yRatio + t * p.speed) % 1)
        if (yNorm < 0.16) continue

        const fadeBottom = Math.min(1, (1 - yNorm) * 6)
        const fadeTop = Math.max(0, Math.min(1, (yNorm - 0.16) / 0.55))
        const sparkFlicker = 0.7 + Math.sin(t * 4.2 + p.phase) * 0.3
        const alpha = fadeBottom * fadeTop * sparkFlicker * (0.35 + p.depth * 0.48)

        const px =
          p.xRatio * w +
          Math.sin(t * p.swayFreq + p.phase) * p.swayAmp * p.depth
        const py = yNorm * h

        const glowR = p.radius * 4.0
        const emberGrad = ctx.createRadialGradient(px, py, 0, px, py, glowR)
        if (p.tone === 0) {
          emberGrad.addColorStop(0, `rgba(255, 237, 213, ${alpha.toFixed(3)})`)
          emberGrad.addColorStop(0.35, `rgba(249, 115, 22, ${(alpha * 0.72).toFixed(3)})`)
          emberGrad.addColorStop(1, 'rgba(234, 88, 12, 0)')
        } else if (p.tone === 1) {
          emberGrad.addColorStop(0, `rgba(254, 240, 138, ${alpha.toFixed(3)})`)
          emberGrad.addColorStop(0.38, `rgba(245, 158, 11, ${(alpha * 0.62).toFixed(3)})`)
          emberGrad.addColorStop(1, 'rgba(217, 119, 6, 0)')
        } else {
          emberGrad.addColorStop(0, `rgba(254, 202, 202, ${(alpha * 0.95).toFixed(3)})`)
          emberGrad.addColorStop(0.4, `rgba(239, 68, 68, ${(alpha * 0.6).toFixed(3)})`)
          emberGrad.addColorStop(1, 'rgba(185, 28, 28, 0)')
        }

        ctx.fillStyle = emberGrad
        ctx.beginPath()
        ctx.arc(px, py, glowR, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.restore()

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render)
      }
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
      style={{
        background:
          'linear-gradient(155deg, #0E090D 0%, #160B0D 36%, #220E0B 72%, #2D1109 100%)',
      }}
    >
      {/* Gradasi Warna Oranye & Merah Halus di Seluruh Kanvas (Agar Tidak Hitam Polos) */}
      <div
        className="absolute -top-28 -left-24 h-[620px] w-[720px] rounded-full blur-[135px]"
        style={{
          background:
            'radial-gradient(circle, rgba(234, 88, 12, 0.26) 0%, rgba(185, 28, 28, 0.13) 52%, transparent 76%)',
        }}
      />
      <div
        className="absolute top-[18%] -right-28 h-[600px] w-[660px] rounded-full blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(220, 38, 38, 0.24) 0%, rgba(249, 115, 22, 0.11) 54%, transparent 76%)',
        }}
      />
      <div
        className="absolute top-[52%] left-[22%] h-[460px] w-[620px] rounded-full blur-[145px]"
        style={{
          background:
            'radial-gradient(circle, rgba(194, 65, 12, 0.18) 0%, rgba(153, 27, 27, 0.09) 55%, transparent 78%)',
        }}
      />

      {/* Siluet Punggung Bukit Belakang (Di Balik Nyala Api) */}
      <svg
        className="absolute inset-x-0 bottom-0 h-48 w-full opacity-55"
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 132L56 118L114 128L178 106L238 120L302 98L368 116L436 96L504 114L572 102L640 120L712 98L782 115L854 95L924 114L996 100L1066 118L1136 102L1208 118L1278 98L1358 114L1440 104V200H0V132Z"
          fill="#260D08"
        />
      </svg>

      {/* Kanvas Animasi Api Menyala & Percikan Bara */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Siluet Pepohonan Hutan Depan di Tepi Bawah (Back-lit oleh Nyala Api) */}
      <svg
        className="absolute inset-x-0 bottom-0 h-28 w-full opacity-85"
        viewBox="0 0 1440 140"
        preserveAspectRatio="none"
        fill="none"
      >
        <defs>
          <linearGradient id="forest-rim-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2A110B" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0C0708" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          d="M0 108L18 92L32 106L52 84L68 103L90 88L108 107L132 85L152 104L178 90L202 108L228 86L250 105L280 91L304 109L334 87L358 106L388 89L414 108L446 84L472 104L504 92L530 109L564 88L590 105L624 90L652 108L684 83L712 104L746 91L774 108L808 87L834 105L870 90L896 108L932 85L958 105L994 91L1022 109L1056 88L1084 107L1120 89L1148 108L1184 85L1212 105L1248 91L1278 109L1314 88L1342 106L1378 90L1408 107L1440 94V140H0V108Z"
          fill="url(#forest-rim-front)"
        />
      </svg>

      {/* Grid Analitik Super Halus */}
      <div
        className="absolute inset-x-0 top-0 h-[380px] opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'linear-gradient(to bottom, black 10%, transparent 90%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 10%, transparent 90%)',
        }}
      />
    </div>
  )
}
