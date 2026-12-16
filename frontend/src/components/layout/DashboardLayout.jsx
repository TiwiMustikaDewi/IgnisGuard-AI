import { Outlet } from 'react-router-dom'
import { Activity, BarChart3, Globe2, ShieldAlert } from 'lucide-react'
import TopNavbar from './TopNavbar'
import BackgroundDecor from './BackgroundDecor'
import ErrorBoundary from '../ui/ErrorBoundary'
import { navigation } from '../../constants/navigation'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'

const DOCK_ICONS = {
  ringkasan: Activity,
  'peta-iklim': Globe2,
  'prediksi-model': BarChart3,
  'mitigasi-risiko': ShieldAlert,
}

export default function DashboardLayout() {
  const { activeNavId, scrollToSection } = useAnalyticalContext()

  return (
    <div className="relative min-h-screen text-zinc-100">
      <BackgroundDecor />
      <TopNavbar />

      <main className="mx-auto w-full max-w-[1680px] px-3.5 py-5 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-12">
        <ErrorBoundary title="Gagal menampilkan modul dashboard">
          <Outlet />
        </ErrorBoundary>
      </main>

      <footer className="mt-8 border-t border-white/8 bg-black/35 pb-20 backdrop-blur-lg lg:pb-0">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-zinc-400 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/ignisguard-logo.png"
              alt="IgnisGuard AI"
              className="h-5 w-5 object-contain"
            />
            <p className="font-medium text-zinc-200">
              IgnisGuard AI · Sistem Analitik &amp; Peringatan Dini Karhutla Indonesia
            </p>
          </div>
          <p className="text-[11.5px] text-zinc-500">
            Sumber: NASA FIRMS VIIRS · NASA POWER · GeoBoundaries ADM2 · BPS 2025 · NOAA ONI
          </p>
        </div>
      </footer>

      {/* Dock Seluler Dark Glassmorphism */}
      <nav
        aria-label="Navigasi cepat seluler"
        className="glass-navbar-shell fixed inset-x-3 bottom-2.5 z-40 rounded-2xl px-2 py-1.5 lg:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {navigation.map((item) => {
            const Icon = DOCK_ICONS[item.id] || Activity
            const active = activeNavId === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-all ${
                  active
                    ? 'bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/35'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Icon size={15} />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
