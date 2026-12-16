import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  BarChart3,
  Globe2,
  MapPin,
  Menu,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react'
import { navigation } from '../../constants/navigation'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'
import useApi from '../../hooks/useApi'

const MODULE_ICONS = {
  ringkasan: Activity,
  'peta-iklim': Globe2,
  'prediksi-model': BarChart3,
  'mitigasi-risiko': ShieldAlert,
}

export default function TopNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const [scrollProgress, setScrollProgress] = useState(0)
  const searchBoxRef = useRef(null)
  const searchInputRef = useRef(null)

  const {
    allDistricts,
    districtId,
    selectedDistrictMeta,
    selectDistrict,
    activeNavId,
    sectionTabs,
    scrollToSection,
  } = useAnalyticalContext()

  const { data, loading, error } = useApi('/api/health', {}, { ttlMs: 60 * 1000 })
  const online = !error && data?.status === 'healthy'

  useEffect(() => {
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight
        const pct =
          docHeight > 40 ? Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100)) : 0
        setScrollProgress(pct)
        ticking = false
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const quickMatches = useMemo(() => {
    const list = allDistricts || []
    const q = quickQuery.trim().toLowerCase()
    if (!q) return list.slice(0, 8)
    return list
      .filter(
        (d) =>
          (d.district_name || '').toLowerCase().includes(q) ||
          (d.province_name || '').toLowerCase().includes(q),
      )
      .slice(0, 12)
  }, [allDistricts, quickQuery])

  useEffect(() => {
    if (!searchOpen) return undefined
    const handleOutside = (event) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target)) {
        setSearchOpen(false)
      }
    }
    const handleEsc = (event) => {
      if (event.key === 'Escape') setSearchOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [searchOpen])

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [searchOpen])

  const handleNavClick = (navId, tabId = null) => {
    scrollToSection(navId, tabId)
    setMobileOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 lg:px-8">
      <div className="glass-navbar-shell relative mx-auto w-full max-w-[1680px] rounded-2xl">
        {/* Garis Progres Scroll Bara Api */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 bottom-0 h-[1.5px] overflow-hidden rounded-full"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F97316] via-[#EF4444] to-[#F59E0B] opacity-85 transition-[width] duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-5">
          {/* Kiri: Brand */}
          <button
            type="button"
            onClick={() => handleNavClick('ringkasan')}
            className="group flex shrink-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] p-1.5 transition-transform duration-200 group-hover:scale-105">
              <img
                src="/ignisguard-logo.png"
                alt="Logo IgnisGuard AI"
                className="h-6 w-6 object-contain"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-white">
                IgnisGuard
              </span>
              <span className="rounded-md border border-orange-400/30 bg-gradient-to-r from-[#F97316]/25 to-[#EF4444]/25 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-orange-300">
                AI
              </span>
            </div>
          </button>

          {/* Tengah: Kapsul Navigasi Terhubung (Scroll-Spy) */}
          <nav
            aria-label="Navigasi analitik terhubung"
            className="hidden items-center justify-center lg:flex"
          >
            <div className="glass-nav-capsule inline-flex items-center gap-1 rounded-full p-1">
              {navigation.map((item) => {
                const Icon = MODULE_ICONS[item.id] || Activity
                const isActive = activeNavId === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] transition-all duration-200 ${
                      isActive
                        ? 'glass-nav-pill-active font-semibold text-white'
                        : 'font-medium text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100'
                    }`}
                  >
                    <Icon
                      size={13.5}
                      className={isActive ? 'text-orange-400' : 'text-zinc-500'}
                    />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Kanan: Pencarian Wilayah + Status Live */}
          <div className="flex shrink-0 items-center gap-2">
            <div ref={searchBoxRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev)
                  setQuickQuery('')
                }}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-all ${
                  districtId
                    ? 'border-orange-500/45 bg-orange-500/15 text-orange-200'
                    : 'border-white/10 bg-white/[0.045] text-zinc-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Search size={13} className="shrink-0 text-orange-400" />
                <span className="max-w-[105px] truncate sm:max-w-[155px]">
                  {selectedDistrictMeta?.district_name || 'Cari Wilayah'}
                </span>
                {districtId && (
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Hapus wilayah terpilih"
                    onClick={(e) => {
                      e.stopPropagation()
                      selectDistrict(null)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation()
                        selectDistrict(null)
                      }
                    }}
                    className="rounded-full bg-orange-500/25 p-0.5 text-orange-200 hover:bg-orange-500 hover:text-white"
                  >
                    <X size={10} />
                  </span>
                )}
              </button>

              {searchOpen && (
                <div className="glass-bento absolute right-0 z-50 mt-2.5 w-72 overflow-hidden p-2.5 sm:w-80">
                  <div className="well-3d flex items-center gap-2 px-3 py-2">
                    <Search size={13.5} className="shrink-0 text-zinc-400" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      placeholder="Ketik kabupaten/kota atau provinsi..."
                      className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div className="mt-2 max-h-60 space-y-0.5 overflow-y-auto">
                    {quickMatches.map((d) => {
                      const active = String(d.district_id) === String(districtId)
                      return (
                        <button
                          key={d.district_id}
                          type="button"
                          onClick={() => {
                            selectDistrict(d)
                            setSearchOpen(false)
                            setQuickQuery('')
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-orange-500/20 font-semibold text-white ring-1 ring-orange-500/40'
                              : 'text-zinc-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="flex items-center gap-1.5 truncate font-medium">
                              <MapPin size={12} className="text-orange-400" />
                              <span className="truncate">{d.district_name}</span>
                            </span>
                            <span className="block truncate pl-4 text-[10.5px] text-zinc-500">
                              {d.province_name || 'Tanpa padanan BPS'}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                    {quickMatches.length === 0 && (
                      <p className="py-4 text-center text-xs text-zinc-500">
                        Wilayah tidak ditemukan.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div
              title={loading ? 'Memeriksa koneksi API' : online ? 'Server analitik aktif' : 'Server analitik terputus'}
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11.5px] font-medium sm:flex ${
                online
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : loading
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
              }`}
            >
              <span
                className={`led-live h-1.5 w-1.5 rounded-full ${
                  loading
                    ? 'bg-amber-400'
                    : online
                      ? 'bg-emerald-400'
                      : 'bg-red-400'
                }`}
              />
              <span className="hidden xl:inline">
                {loading ? 'Sinkronisasi' : online ? 'Live' : 'Offline'}
              </span>
            </div>

            <button
              type="button"
              aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] p-2 text-zinc-200 hover:bg-white/10 lg:hidden"
            >
              {mobileOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {/* Menu Seluler */}
        {mobileOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="border-t border-white/10 px-3.5 py-3 lg:hidden"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {navigation.map((item) => {
                const active = activeNavId === item.id
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 ${
                      active
                        ? 'border-orange-500/40 bg-orange-500/12'
                        : 'border-white/8 bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className="flex w-full items-center justify-between text-left text-xs font-semibold text-white"
                    >
                      <span>{item.label}</span>
                      {active && (
                        <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-medium text-white">
                          Aktif
                        </span>
                      )}
                    </button>
                    {item.tabs && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.tabs.map((tab) => {
                          const isTabActive = active && sectionTabs[item.id] === tab.id
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => handleNavClick(item.id, tab.id)}
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                isTabActive
                                  ? 'bg-orange-500 text-white'
                                  : 'bg-white/[0.06] text-zinc-300'
                              }`}
                            >
                              {tab.label}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </nav>
        )}
      </div>
    </header>
  )
}
