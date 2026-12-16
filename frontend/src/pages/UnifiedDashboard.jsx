import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { navigation, resolveSectionFromLocation } from '../constants/navigation'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import { KpiGridSkeleton, PanelSkeleton } from '../components/ui/Skeleton'
import Overview from './Overview'

const PetaIklim = lazy(() => import('./PetaIklim'))
const PrediksiModel = lazy(() => import('./PrediksiModel'))
const MitigasiKerentanan = lazy(() => import('./MitigasiKerentanan'))

function SectionFallback() {
  return (
    <div className="space-y-5 py-4">
      <KpiGridSkeleton count={4} />
      <PanelSkeleton height={340} />
    </div>
  )
}

function LazyConnectedSection({ id, index, forceMountUpTo, children }) {
  const ref = useRef(null)
  const [inViewMounted, setInViewMounted] = useState(false)
  const mounted = inViewMounted || forceMountUpTo >= index

  useEffect(() => {
    if (mounted) return undefined
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      const idRaf = requestAnimationFrame(() => setInViewMounted(true))
      return () => cancelAnimationFrame(idRaf)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInViewMounted(true)
          observer.disconnect()
        }
      },
      { rootMargin: '750px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [mounted])

  return (
    <section
      id={id}
      ref={ref}
      className="scroll-mt-20 pt-6"
      style={{ minHeight: mounted ? undefined : '520px' }}
    >
      {mounted ? (
        <Suspense fallback={<SectionFallback />}>{children}</Suspense>
      ) : (
        <SectionFallback />
      )}
    </section>
  )
}

export default function UnifiedDashboard() {
  const location = useLocation()
  const { forceMountUpTo, reportScrollSpySection, scrollToSection } =
    useAnalyticalContext()
  const didInitialJumpRef = useRef(false)

  // Jika pengguna membuka URL langsung seperti /peta-iklim atau /prediksi-model, arahkan mulus ke bagian tersebut
  useEffect(() => {
    if (didInitialJumpRef.current) return
    didInitialJumpRef.current = true
    const meta = resolveSectionFromLocation(location.pathname, location.search)
    if (meta.navId !== 'ringkasan') {
      scrollToSection(meta.navId, meta.tab)
    }
  }, [location.pathname, location.search, scrollToSection])

  // Scroll-Spy: otomatis memindahkan highlight judul di navbar saat pengguna scroll ke bawah/atas
  useEffect(() => {
    let ticking = false
    const evaluateActiveSection = () => {
      const triggerY = window.innerHeight * 0.34
      let currentId = navigation[0].id

      for (const item of navigation) {
        const el = document.getElementById(item.sectionId)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top <= triggerY) {
          currentId = item.id
        }
      }

      reportScrollSpySection(currentId)
      ticking = false
    }

    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(evaluateActiveSection)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    evaluateActiveSection()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [reportScrollSpySection])

  return (
    <div className="space-y-10">
      <section id="section-ringkasan" className="scroll-mt-20">
        <Overview />
      </section>

      <LazyConnectedSection
        id="section-peta-iklim"
        index={1}
        forceMountUpTo={forceMountUpTo}
      >
        <PetaIklim connected />
      </LazyConnectedSection>

      <LazyConnectedSection
        id="section-prediksi-model"
        index={2}
        forceMountUpTo={forceMountUpTo}
      >
        <PrediksiModel connected />
      </LazyConnectedSection>

      <LazyConnectedSection
        id="section-mitigasi-risiko"
        index={3}
        forceMountUpTo={forceMountUpTo}
      >
        <MitigasiKerentanan connected />
      </LazyConnectedSection>
    </div>
  )
}
