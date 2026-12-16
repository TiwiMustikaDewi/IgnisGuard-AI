import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Activity, BarChart3, Globe2, ShieldAlert } from 'lucide-react'
import TopNavbar from './TopNavbar'
import BackgroundDecor from './BackgroundDecor'
import ErrorBoundary from '../ui/ErrorBoundary'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'

const MOBILE_DOCK = [
  { path: '/', label: 'Ringkasan', icon: Activity, matches: ['/'] },
  {
    path: '/peta-iklim',
    label: 'Peta & Iklim',
    icon: Globe2,
    matches: ['/peta-iklim', '/geospatial', '/climate'],
  },
  {
    path: '/prediksi-model',
    label: 'Prediksi',
    icon: BarChart3,
    matches: ['/prediksi-model', '/early-warning', '/model-performance'],
  },
  {
    path: '/mitigasi-risiko',
    label: 'Mitigasi',
    icon: ShieldAlert,
    matches: ['/mitigasi-risiko', '/mitigation', '/vulnerability'],
  },
]

export default function DashboardLayout() {
  const location = useLocation()
  const { contextSearchString } = useAnalyticalContext()

  return (
    <div className="relative min-h-screen text-[#0F172A]">
      <BackgroundDecor />
      <TopNavbar />

      <main className="mx-auto w-full max-w-[1920px] px-3.5 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
        <ErrorBoundary title="Gagal menampilkan modul dashboard">
          <Outlet />
        </ErrorBoundary>
      </main>

      <footer className="mt-6 border-t border-slate-200 bg-white pb-20 lg:pb-0">
        <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[#475569] sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/ignisguard-logo.png"
              alt="IgnisGuard AI"
              className="h-6 w-6 object-contain"
            />
            <p className="font-semibold text-[#0F172A]">
              IgnisGuard AI · Pemantauan &amp; Peringatan Dini Karhutla Indonesia · 2026
            </p>
          </div>
          <p>
            Sumber data riset terpadu: NASA FIRMS VIIRS, NASA POWER, GeoBoundaries ADM2, BPS 2025, NOAA ONI.
          </p>
        </div>
      </footer>

      {/* DOCK NAVIGASI BAWAH RESPONSIF KHUSUS SELULER & TABLET KECIL */}
      <nav
        aria-label="Navigasi cepat seluler"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 py-1.5 shadow-[0_-6px_20px_rgba(15,23,42,0.08)] backdrop-blur-lg lg:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {MOBILE_DOCK.map((item) => {
            const Icon = item.icon
            const active = item.matches.includes(location.pathname)
            return (
              <NavLink
                key={item.path}
                to={`${item.path}${contextSearchString}`}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#FFF7ED] text-[#EA580C]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Icon size={16} />
                <span className="truncate">{item.label}</span>
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
