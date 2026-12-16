import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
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
  '/': Activity,
  '/peta-iklim': Globe2,
  '/prediksi-model': BarChart3,
  '/mitigasi-risiko': ShieldAlert,
}

function buildMergedTarget(subPath, contextSearchString) {
  const [baseWithQuery, hash] = subPath.split('#')
  const [basePath, tabQuery] = baseWithQuery.split('?')

  const merged = new URLSearchParams(
    contextSearchString?.startsWith('?')
      ? contextSearchString.slice(1)
      : contextSearchString || '',
  )
  merged.delete('tab')

  if (tabQuery) {
    const extra = new URLSearchParams(tabQuery)
    extra.forEach((value, key) => {
      merged.set(key, value)
    })
  }

  const queryStr = merged.toString()
  return `${basePath}${queryStr ? `?${queryStr}` : ''}${hash ? `#${hash}` : ''}`
}

export default function TopNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [hoveredPath, setHoveredPath] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const searchBoxRef = useRef(null)
  const searchInputRef = useRef(null)

  const location = useLocation()
  const navigate = useNavigate()
  const {
    contextSearchString,
    allDistricts,
    districtId,
    selectedDistrictMeta,
    selectDistrict,
  } = useAnalyticalContext()
  const { data, loading, error } = useApi('/api/health', {}, { ttlMs: 60 * 1000 })
  const online = !error && data?.status === 'healthy'

  const activeModule = useMemo(
    () =>
      navigation.find((item) => item.matchPaths.includes(location.pathname)) ||
      navigation[0],
    [location.pathname],
  )

  const displayedModule = useMemo(
    () =>
      (hoveredPath && navigation.find((item) => item.path === hoveredPath)) ||
      activeModule,
    [hoveredPath, activeModule],
  )

  const currentTab = useMemo(
    () => new URLSearchParams(location.search).get('tab'),
    [location.search],
  )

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

  const handleSubmenuClick = (event, subItem) => {
    const [, hash] = subItem.path.split('#')
    const targetUrl = buildMergedTarget(subItem.path, contextSearchString)

    if (hash && location.pathname === '/') {
      event.preventDefault()
      navigate(targetUrl)
      requestAnimationFrame(() => {
        const el = document.getElementById(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } else if (hash) {
      event.preventDefault()
      navigate(targetUrl)
      setTimeout(() => {
        const el = document.getElementById(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 160)
    }

    setMobileOpen(false)
    setHoveredPath(null)
  }

  const isSubItemActive = (subItem) => {
    if (displayedModule.path !== activeModule.path) return false
    if (subItem.tab) {
      if (currentTab) return currentTab === subItem.tab
      if (location.pathname === '/climate') return subItem.tab === 'iklim'
      if (location.pathname === '/model-performance') return subItem.tab === 'evaluasi'
      if (location.pathname === '/vulnerability') return subItem.tab === 'kerentanan'
      return displayedModule.submenus[0]?.tab === subItem.tab
    }
    const [, hash] = subItem.path.split('#')
    if (hash) return location.hash === `#${hash}`
    return location.pathname === '/' && !location.hash
  }

  return (
    <header
      className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] backdrop-blur-xl"
      onMouseLeave={() => setHoveredPath(null)}
    >
      {/* BARIS NAVIGASI UTAMA BERSIH PUTIH & SEIMBANG */}
      <div className="mx-auto flex w-full max-w-[1920px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* KIRI: LOGO PERISAI 3D + IDENTITAS */}
        <NavLink
          to={`/${contextSearchString}`}
          onClick={() => setHoveredPath(null)}
          className="group flex shrink-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-1 shadow-xs transition-transform duration-200 group-hover:scale-105">
            <img
              src="/ignisguard-logo.png"
              alt="Logo IgnisGuard AI"
              className="h-8 w-8 object-contain"
            />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[#0F172A]">
                IgnisGuard
              </span>
              <span className="rounded-md bg-[#EA580C] px-1.5 py-0.5 text-[10px] font-bold text-white">
                AI
              </span>
            </div>
            <span className="hidden text-[11px] font-medium text-[#475569] sm:block">
              Pantauan Karhutla Indonesia
            </span>
          </div>
        </NavLink>

        {/* TENGAH: 4 MODUL SEIMBANG DALAM KAPSUL MODERN (TERISI RATA TANPA SPACE KOSONG) */}
        <nav
          aria-label="Navigasi utama"
          className="hidden flex-1 items-center justify-center px-2 lg:flex"
        >
          <div className="inline-flex w-full max-w-[700px] items-center justify-between gap-1 rounded-full border border-slate-200 bg-slate-100/90 p-1">
            {navigation.map((item) => {
              const Icon = MODULE_ICONS[item.path] || Activity
              const isCurrentRoute = activeModule.path === item.path
              const isHighlighted = displayedModule.path === item.path
              return (
                <NavLink
                  key={item.path}
                  to={`${item.path}${contextSearchString}`}
                  onMouseEnter={() => setHoveredPath(item.path)}
                  onFocus={() => setHoveredPath(item.path)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition-all duration-150 ${
                    isCurrentRoute
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : isHighlighted
                        ? 'bg-white text-[#EA580C] shadow-xs'
                        : 'text-[#475569] hover:bg-white/70 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon
                    size={14}
                    className={
                      isCurrentRoute
                        ? 'text-[#F97316]'
                        : isHighlighted
                          ? 'text-[#EA580C]'
                          : 'text-[#64748B]'
                    }
                  />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              )
            })}
          </div>
        </nav>

        {/* KANAN: PENCARIAN WILAYAH + STATUS API + TOMBOL SELULER */}
        <div className="flex shrink-0 items-center gap-2">
          <div ref={searchBoxRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev)
                setQuickQuery('')
              }}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                districtId
                  ? 'border-[#EA580C]/40 bg-[#FFF7ED] text-[#C2410C]'
                  : 'border-slate-200 bg-slate-50 text-[#0F172A] hover:border-slate-300 hover:bg-white'
              }`}
            >
              <Search size={13} className="shrink-0 text-[#EA580C]" />
              <span className="max-w-[115px] truncate sm:max-w-[165px]">
                {selectedDistrictMeta?.district_name || 'Cari Kab/Kota'}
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
                  className="rounded-full bg-[#EA580C]/15 p-0.5 text-[#C2410C] hover:bg-[#EA580C] hover:text-white"
                >
                  <X size={11} />
                </span>
              )}
            </button>

            {searchOpen && (
              <div className="card-3d-ceramic absolute right-0 z-50 mt-2 w-72 overflow-hidden p-2.5 text-[#0F172A] sm:w-80">
                <div className="well-3d flex items-center gap-2 px-3 py-2">
                  <Search size={14} className="shrink-0 text-[#475569]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Ketik kabupaten/kota atau provinsi..."
                    className="w-full bg-transparent text-xs font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
                  />
                </div>
                <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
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
                            ? 'bg-[#0F172A] font-semibold text-white'
                            : 'hover:bg-[#FFF7ED]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="flex items-center gap-1.5 truncate font-semibold">
                            <MapPin
                              size={12}
                              className={active ? 'text-[#F97316]' : 'text-[#EA580C]'}
                            />
                            <span className="truncate">{d.district_name}</span>
                          </span>
                          <span
                            className={`block truncate pl-4 text-[10px] ${
                              active ? 'text-slate-300' : 'text-[#475569]'
                            }`}
                          >
                            {d.province_name || 'Tanpa padanan BPS'}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                  {quickMatches.length === 0 && (
                    <p className="py-4 text-center text-xs text-[#475569]">
                      Wilayah tidak ditemukan.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold sm:flex ${
              online
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : loading
                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            <span
              className={`led-live h-2 w-2 rounded-full ${
                loading
                  ? 'bg-[#F59E0B]'
                  : online
                    ? 'bg-[#16A34A]'
                    : 'bg-[#DC2626]'
              }`}
            />
            <span>
              {loading ? 'Memuat' : online ? 'API Aktif' : 'Terputus'}
            </span>
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-[#0F172A] hover:bg-slate-100 lg:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* STRIP SUBMENU RINGKAS (MUNCUL RATA & BERSIH DI BAWAH BAR) */}
      <div className="hidden border-t border-slate-100 bg-slate-50/90 lg:block">
        <div className="mx-auto flex w-full max-w-[1920px] items-center justify-between gap-4 px-4 py-1.5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              {displayedModule.label}:
            </span>
            {displayedModule.submenus.map((sub) => {
              const subActive = isSubItemActive(sub)
              const to = buildMergedTarget(sub.path, contextSearchString)
              return (
                <NavLink
                  key={sub.path}
                  to={to}
                  onClick={(e) => handleSubmenuClick(e, sub)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                    subActive
                      ? 'bg-[#EA580C] text-white shadow-xs'
                      : 'bg-white text-[#475569] ring-1 ring-slate-200/80 hover:text-[#0F172A]'
                  }`}
                >
                  {sub.label}
                </NavLink>
              )
            })}
          </div>

          <p className="truncate text-[11px] font-medium text-[#475569]">
            {displayedModule.description}
          </p>
        </div>
      </div>

      {/* DRAWER MENU SELULER LENGKAP */}
      {mobileOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
        >
          <div className="grid gap-2.5 sm:grid-cols-2">
            {navigation.map((item) => {
              const active = activeModule.path === item.path
              return (
                <div
                  key={item.path}
                  className={`rounded-2xl border p-3 ${
                    active
                      ? 'border-[#EA580C]/40 bg-[#FFF7ED]/60'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <NavLink
                    to={`${item.path}${contextSearchString}`}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between text-sm font-bold text-[#0F172A]"
                  >
                    <span>{item.label}</span>
                    {active && (
                      <span className="rounded-full bg-[#EA580C] px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Aktif
                      </span>
                    )}
                  </NavLink>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.submenus.map((sub) => (
                      <NavLink
                        key={sub.path}
                        to={buildMergedTarget(sub.path, contextSearchString)}
                        onClick={(e) => handleSubmenuClick(e, sub)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          isSubItemActive(sub)
                            ? 'bg-[#0F172A] text-white'
                            : 'bg-white text-[#0F172A] ring-1 ring-slate-200'
                        }`}
                      >
                        {sub.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </nav>
      )}
    </header>
  )
}
