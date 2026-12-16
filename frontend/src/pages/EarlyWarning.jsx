import { useCallback, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SpatialRadarGauge from '../components/ui/SpatialRadarGauge'
import CountUpText from '../components/ui/CountUpText'
import RevealSection from '../components/ui/RevealSection'
import ErrorState from '../components/ui/ErrorState'
import StatusBadge from '../components/ui/StatusBadge'
import RegionFilterControls from '../components/ui/RegionFilterControls'
import ContextualJourneyLinks from '../components/ui/ContextualJourneyLinks'
import {
  KpiGridSkeleton,
  MapSkeleton,
  PanelSkeleton,
  TableSkeleton,
} from '../components/ui/Skeleton'

import PredictionMap from '../components/maps/PredictionMap'

import useApi from '../hooks/useApi'
import { useBoundaries, useMergedGeoJson } from '../hooks/useBoundaries'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import {
  formatNumber,
  formatPercent,
  formatMonth,
  formatShortMonth,
  formatActivityLabel,
  activityColors,
} from '../utils/formatters'

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
const CLASS_PILLS = [
  { value: 'All', label: 'Semua Kelas' },
  { value: 'High', label: 'Tinggi (≥ 17)' },
  { value: 'Moderate', label: 'Sedang (2–16)' },
  { value: 'Low', label: 'Rendah (0–1)' },
]

const DARK_TOOLTIP = {
  backgroundColor: 'rgba(15, 18, 26, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#F4F4F5',
}

export default function EarlyWarning({ embedded = false, hideFilterBar = false }) {
  const {
    effectivePredictionMonth: activeMonth,
    province,
    districtId,
    activityClass,
    selectedDistrictMeta,
    setMonth,
    setActivityClass,
    selectDistrict,
  } = useAnalyticalContext()

  const [islandScopeMode, setIslandScopeMode] = useState('full_year')
  const [selectedIsland, setSelectedIsland] = useState('All')
  const [islandSearch, setIslandSearch] = useState('')
  const [highFilter, setHighFilter] = useState('any_high')

  const boundaries = useBoundaries()

  const summary = useApi('/api/early-warning/summary', {
    month: activeMonth,
    province,
    district_id: districtId,
  })
  const predictions = useApi('/api/early-warning/predictions', {
    month: activeMonth,
  })
  const islandStats = useApi(
    '/api/early-warning/island-breakdown',
    {
      month: islandScopeMode === 'selected_month' ? activeMonth : undefined,
      island: selectedIsland === 'All' ? undefined : selectedIsland,
    },
  )

  const data = summary.data
  const allPredictions = useMemo(() => predictions.data || [], [predictions.data])

  const selectedDistrictRecord = useMemo(() => {
    if (!districtId) return null
    return (
      allPredictions.find(
        (item) => String(item.district_id) === String(districtId),
      ) || null
    )
  }, [allPredictions, districtId])

  const distribution = useMemo(
    () =>
      data
        ? [
            { name: 'Low', label: 'Rendah', value: data.low },
            { name: 'Moderate', label: 'Sedang', value: data.moderate },
            { name: 'High', label: 'Tinggi', value: data.high },
          ]
        : [],
    [data],
  )

  const recall =
    data && data.actual_high > 0
      ? (data.actual_high - data.missed_high) / data.actual_high
      : null

  const mapProperties = useCallback((baseProps, record) => {
    if (record) {
      return { ...baseProps, ...record, data_matched: true }
    }
    return {
      ...baseProps,
      predicted_label: null,
      probability_high: null,
      data_matched: false,
    }
  }, [])

  const mergedGeoJson = useMergedGeoJson(
    boundaries.data,
    allPredictions,
    mapProperties,
  )

  const islands = useMemo(() => islandStats.data?.islands || [], [islandStats.data])
  const islandDistricts = useMemo(() => {
    const raw = islandStats.data?.districts || []
    const q = islandSearch.trim().toLowerCase()
    return raw
      .filter((item) => {
        if (highFilter === 'any_high' && item.actual_high === 0 && item.predicted_high === 0) {
          return false
        }
        if (highFilter === 'actual_high' && item.actual_high === 0) {
          return false
        }
        if (province && (item.province_name || '').toLowerCase() !== province.toLowerCase()) {
          return false
        }
        if (
          q &&
          !(item.district_name || '').toLowerCase().includes(q) &&
          !(item.province_name || '').toLowerCase().includes(q) &&
          !(item.island || '').toLowerCase().includes(q)
        ) {
          return false
        }
        return true
      })
      .slice(0, 60)
  }, [islandStats.data, islandSearch, highFilter, province])

  return (
    <div className="space-y-5">
      {!hideFilterBar &&
        (embedded ? (
          <div className="glass-bento p-4">
            <RegionFilterControls
              showYear
              yearLocked2025
              showMonth
              monthRequired
              showProvince
              showDistrict
              showActivityClass
            />
          </div>
        ) : (
          <PageHeader
            eyebrow="04 · Peringatan Dini Bulanan (Evaluasi 2025)"
            title="Prediksi Aktivitas Hotspot &"
            accentText="Aktual vs Prediksi Pulau"
            accentTone="indigo"
            description="Prediksi historis XGBoost 2025 serta perbandingan kejadian Aktual Tinggi dan Prediksi Tinggi tiap pulau."
          >
            <RegionFilterControls
              showYear
              yearLocked2025
              showMonth
              monthRequired
              showProvince
              showDistrict
              showActivityClass
            />
          </PageHeader>
        ))}

      {/* KONTROL TIMELINE BULAN 2025 & KELAS RINGKAS */}
      <div className="glass-bento flex flex-col gap-2.5 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-[11px] font-medium uppercase tracking-wider text-orange-400">
            Bulan 2025:
          </span>
          <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto">
            {MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(m)}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition-all sm:px-3 ${
                  activeMonth === m
                    ? 'glass-nav-pill-active font-semibold text-white'
                    : 'bg-white/[0.04] font-medium text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100'
                }`}
              >
                {formatShortMonth(m)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CLASS_PILLS.map((pill) => {
            const active = activityClass === pill.value
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => setActivityClass(pill.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  active
                    ? 'border border-orange-400/50 bg-orange-500/20 font-semibold text-white'
                    : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {pill.label}
              </button>
            )
          })}
        </div>
      </div>

      {summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : summary.loading ? (
        <KpiGridSkeleton count={4} />
      ) : data ? (
        <RevealSection
          stagger={0.07}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            title="Aktivitas Rendah"
            value={formatNumber(data.low)}
            description="Wilayah diprediksi 0–1 titik panas"
            accent="#22C55E"
          />
          <StatCard
            title="Aktivitas Sedang"
            value={formatNumber(data.moderate)}
            description="Wilayah diprediksi 2–16 titik panas"
            accent="#F59E0B"
          />
          <StatCard
            title="Aktivitas Tinggi (Siaga)"
            value={formatNumber(data.high)}
            description="Wilayah diprediksi ≥ 17 titik panas"
            accent="#EF4444"
          />
          <StatCard
            variant="featured"
            featuredTone="ember"
            title="Ketepatan Deteksi Bulan Ini"
            value={formatPercent(recall)}
            progress={(recall || 0) * 100}
            description={`${formatMonth(activeMonth)} 2025 · ${formatNumber(data.actual_high - data.missed_high)}/${formatNumber(data.actual_high)} kejadian Tinggi tertangkap`}
          />
        </RevealSection>
      ) : null}

      <RevealSection stagger={0.08} className="grid items-start gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          {boundaries.error || predictions.error ? (
            <ErrorState
              message={boundaries.error || predictions.error}
              onRetry={() => {
                boundaries.refetch()
                predictions.refetch()
              }}
            />
          ) : boundaries.loading || !mergedGeoJson ? (
            <MapSkeleton title="Memuat peta prediksi aktivitas 2025..." />
          ) : (
            <PredictionMap
              data={mergedGeoJson}
              month={activeMonth}
              provinceFilter={province}
              activityFilter={activityClass}
              selectedDistrictId={districtId}
              selectedDistrictMeta={selectedDistrictMeta}
              onSelect={(props) => selectDistrict(props)}
              isRefreshing={predictions.isFetching}
            />
          )}
        </div>

        <div className="space-y-4 xl:col-span-4">
          {summary.loading ? (
            <PanelSkeleton height={340} />
          ) : data ? (
            <>
              <div className="glass-bento min-w-0 p-5">
                <h3 className="text-[15.5px] font-semibold text-white">
                  Sebaran{' '}
                  <span className="title-accent-ember ml-1">Kelas Prediksi</span>
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {formatMonth(activeMonth)} 2025 · <CountUpText value={formatNumber(data.total_districts)} /> wilayah
                </p>

                {data.total_districts > 0 && (
                  <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    {distribution.map((item) => {
                      const pct = (item.value / data.total_districts) * 100
                      if (pct <= 0) return null
                      return (
                        <div
                          key={item.name}
                          style={{
                            width: `${pct}%`,
                            backgroundColor: activityColors[item.name],
                          }}
                          title={`${item.label}: ${formatNumber(item.value)}`}
                        />
                      )
                    })}
                  </div>
                )}

                <div className="relative mt-2 h-[185px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distribution.filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="label"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                        stroke="none"
                        isAnimationActive={false}
                      >
                        {distribution
                          .filter((d) => d.value > 0)
                          .map((item) => (
                            <Cell key={item.name} fill={activityColors[item.name]} />
                          ))}
                      </Pie>
                      <Tooltip contentStyle={DARK_TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="tabular-nums text-xl font-semibold text-white">
                      <CountUpText value={formatNumber(data.total_districts)} />
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Wilayah
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {distribution.map((item) => {
                    const pct =
                      data.total_districts > 0
                        ? (item.value / data.total_districts) * 100
                        : 0
                    return (
                      <div key={item.name} className="flex items-center justify-between">
                        <StatusBadge value={item.name} variant="activity" />
                        <span className="tabular-nums text-xs font-medium text-zinc-200">
                          {formatNumber(item.value)} ({pct.toFixed(1).replace('.', ',')}%)
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="glass-bento min-w-0 p-5">
                <h3 className="text-[15.5px] font-semibold text-white">
                  Evaluasi Aktual vs Prediksi Bulanan
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Kelas Tinggi · {formatMonth(activeMonth)} 2025
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  {[
                    ['Aktual Tinggi', data.actual_high, 'text-zinc-100', 'well-3d'],
                    ['Terdeteksi Benar', data.actual_high - data.missed_high, 'text-emerald-400', 'border-emerald-500/25 bg-emerald-500/10'],
                    ['Tinggi Terlewat', data.missed_high, 'text-red-400', 'border-red-500/25 bg-red-500/10'],
                    ['Peringatan Palsu', data.false_high_alerts, 'text-amber-400', 'border-amber-500/25 bg-amber-500/10'],
                  ].map(([label, value, colorCls, cls]) => (
                    <div
                      key={label}
                      className={`rounded-xl border p-3 ${cls}`}
                    >
                      <p className="text-[11px] font-normal text-zinc-400">{label}</p>
                      <p className={`tabular-nums mt-1 text-lg font-semibold ${colorCls}`}>
                        <CountUpText value={formatNumber(value)} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </RevealSection>

      {/* AKTUAL TINGGI VS PREDIKSI TINGGI TIAP PULAU */}
      <RevealSection className="glass-bento p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/12 px-2.5 py-0.5 text-[10.5px] font-medium text-orange-300">
              Evaluasi Nasional · Uji 2025
            </span>
            <h3 className="mt-1.5 text-[17px] font-semibold tracking-[-0.005em] text-white sm:text-[18px]">
              Perbandingan{' '}
              <span className="title-accent-ember mx-1">
                Aktual Tinggi vs Prediksi Tinggi
              </span>{' '}
              Tiap Pulau
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              6.228 observasi kabupaten-bulan di 7 gugus pulau utama · Klik kartu pulau untuk menyaring daftar wilayah
            </p>
          </div>

          <div className="glass-nav-capsule inline-flex shrink-0 gap-1 rounded-full p-1 text-xs">
            <button
              type="button"
              onClick={() => setIslandScopeMode('full_year')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${
                islandScopeMode === 'full_year'
                  ? 'glass-nav-pill-active font-semibold text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Sepanjang 2025
            </button>
            <button
              type="button"
              onClick={() => setIslandScopeMode('selected_month')}
              className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${
                islandScopeMode === 'selected_month'
                  ? 'glass-nav-pill-active font-semibold text-white'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {formatMonth(activeMonth)} 2025
            </button>
          </div>
        </div>

        {islandStats.loading ? (
          <div className="mt-4 space-y-4">
            <PanelSkeleton height={280} />
            <TableSkeleton rows={5} />
          </div>
        ) : islandStats.error ? (
          <ErrorState message={islandStats.error} onRetry={islandStats.refetch} />
        ) : (
          <>
            <div className="mt-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={islands.filter((i) => i.island !== 'Non-Administratif')}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="island" stroke="#A1A1AA" fontSize={11} />
                  <YAxis stroke="#A1A1AA" fontSize={11} />
                  <Tooltip contentStyle={DARK_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="actual_high"
                    name="Aktual Tinggi (≥17 hotspot)"
                    fill="#EF4444"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="predicted_high"
                    name="Prediksi Tinggi AI"
                    fill="#F97316"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="true_high"
                    name="Tepat Terdeteksi AI"
                    fill="#22C55E"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {islands
                .filter((isl) => isl.island !== 'Non-Administratif')
                .map((isl) => {
                  const isActiveIsl = selectedIsland === isl.island
                  return (
                    <button
                      key={isl.island}
                      type="button"
                      onClick={() =>
                        setSelectedIsland(isActiveIsl ? 'All' : isl.island)
                      }
                      className={`rounded-2xl border p-3.5 text-left transition-all ${
                        isActiveIsl
                          ? 'border-orange-500/55 bg-orange-500/12'
                          : 'border-white/8 bg-white/[0.03] hover:border-white/18 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-white">
                          {isl.island}
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                          {isl.district_count} kab/kota
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg border border-red-500/25 bg-red-500/10 p-1.5">
                          <p className="text-[10px] text-red-300">Aktual</p>
                          <p className="tabular-nums text-sm font-semibold text-red-300">
                            <CountUpText value={formatNumber(isl.actual_high)} />
                          </p>
                        </div>
                        <div className="rounded-lg border border-orange-500/25 bg-orange-500/10 p-1.5">
                          <p className="text-[10px] text-orange-300">Prediksi</p>
                          <p className="tabular-nums text-sm font-semibold text-orange-300">
                            <CountUpText value={formatNumber(isl.predicted_high)} />
                          </p>
                        </div>
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-1.5">
                          <p className="text-[10px] text-emerald-300">Tepat</p>
                          <p className="tabular-nums text-sm font-semibold text-emerald-300">
                            <CountUpText value={formatNumber(isl.true_high)} />
                          </p>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-zinc-400">
                        Hotspot: <span className="font-medium text-zinc-200">{formatNumber(isl.actual_hotspot_count)}</span> · Recall:{' '}
                        <span className="font-medium text-zinc-200">
                          {isl.recall_high != null ? formatPercent(isl.recall_high) : '—'}
                        </span>
                      </p>
                    </button>
                  )
                })}
            </div>

            <div className="well-3d mt-5 flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Sumatera', 'Kalimantan', 'Bali & Nusa Tenggara', 'Sulawesi', 'Jawa', 'Maluku', 'Papua'].map((islName) => (
                  <button
                    key={islName}
                    type="button"
                    onClick={() => setSelectedIsland(islName)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                      selectedIsland === islName
                        ? 'glass-nav-pill-active font-semibold text-white'
                        : 'border border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {islName === 'All' ? 'Semua Pulau' : islName}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
                  <Search size={13} className="text-zinc-400" />
                  <input
                    type="text"
                    value={islandSearch}
                    onChange={(e) => setIslandSearch(e.target.value)}
                    placeholder="Cari kab/kota atau provinsi..."
                    className="w-44 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none sm:w-52"
                  />
                </div>
                <select
                  aria-label="Filter kejadian tinggi"
                  value={highFilter}
                  onChange={(e) => setHighFilter(e.target.value)}
                  className="rounded-full border border-white/10 bg-[#141822] px-3 py-1.5 text-xs font-medium text-zinc-200"
                >
                  <option value="any_high">Ada Aktual/Prediksi Tinggi</option>
                  <option value="actual_high">Hanya Aktual Tinggi</option>
                  <option value="all">Tampilkan Semua Wilayah</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium text-zinc-400">
                    <th className="p-3">No</th>
                    <th className="p-3">Kabupaten / Kota</th>
                    <th className="p-3">Provinsi</th>
                    <th className="p-3">Pulau</th>
                    <th className="p-3 text-right text-red-400">
                      {islandScopeMode === 'full_year' ? 'Aktual Tinggi (Bln)' : 'Aktual Tinggi'}
                    </th>
                    <th className="p-3 text-right text-orange-400">
                      {islandScopeMode === 'full_year' ? 'Prediksi Tinggi (Bln)' : 'Prediksi Tinggi'}
                    </th>
                    <th className="p-3 text-right text-emerald-400">Tepat Tinggi</th>
                    <th className="p-3 text-right">Hotspot Aktual</th>
                    <th className="p-3 text-right">Skor Maks</th>
                  </tr>
                </thead>
                <tbody>
                  {islandDistricts.map((item, idx) => {
                    const isSelected = String(item.district_id) === String(districtId)
                    return (
                      <tr
                        key={item.district_id}
                        onClick={() => selectDistrict(item)}
                        className={`cursor-pointer border-b border-white/6 transition-colors ${
                          isSelected ? 'bg-orange-500/15' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <td className="tabular-nums p-3 text-zinc-500">{idx + 1}</td>
                        <td className="p-3 font-medium text-zinc-100">{item.district_name}</td>
                        <td className="p-3 text-zinc-400">{item.province_name || 'Tidak Tersedia'}</td>
                        <td className="p-3">
                          <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                            {item.island}
                          </span>
                        </td>
                        <td className="tabular-nums p-3 text-right font-semibold text-red-400">
                          {formatNumber(item.actual_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-semibold text-orange-400">
                          {formatNumber(item.predicted_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-semibold text-emerald-400">
                          {formatNumber(item.true_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right text-zinc-200">
                          {formatNumber(item.actual_hotspot_count)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-medium text-indigo-300">
                          {formatPercent(item.probability_high)}
                        </td>
                      </tr>
                    )
                  })}
                  {islandDistricts.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-zinc-500">
                        Tidak ada kabupaten/kota yang cocok dengan filter pulau dan pencarian saat ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </RevealSection>

      {/* DETAIL PREDIKSI WILAYAH TERPILIH */}
      <RevealSection className="glass-bento-ember p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-[0.07em] text-orange-400">
              Inspektor Prediksi Wilayah
            </p>
            <h3 className="mt-0.5 text-[17px] font-semibold text-white">
              {selectedDistrictRecord
                ? selectedDistrictRecord.district_name
                : 'Klik Peta atau Daftar Wilayah'}
            </h3>
          </div>
          {districtId && (
            <button
              type="button"
              onClick={() => selectDistrict(null)}
              className="btn-3d-pill px-3.5 py-1.5 text-xs font-medium"
            >
              Reset Pilihan
            </button>
          )}
        </div>

        {selectedDistrictRecord ? (
          <div className="mt-4 flex flex-col gap-5 xl:flex-row xl:items-center">
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-zinc-400">
                  {selectedDistrictRecord.province_name || 'Tanpa padanan BPS'} ·{' '}
                  {formatMonth(activeMonth)} 2025 ·{' '}
                  {selectedDistrictRecord.prediction_origin === 'held_out_test_2025'
                    ? 'Data Uji Terpisah 2025'
                    : selectedDistrictRecord.prediction_origin || 'Evaluasi Historis 2025'}
                </p>
                <StatusBadge
                  value={selectedDistrictRecord.predicted_label}
                  variant="activity"
                />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Prediksi AI', formatActivityLabel(selectedDistrictRecord.predicted_label), 'text-orange-300'],
                  ['Kondisi Aktual', formatActivityLabel(selectedDistrictRecord.actual_label), 'text-zinc-100'],
                  ['Skor Kelas Tinggi', formatPercent(selectedDistrictRecord.probability_high), 'text-red-400'],
                  ['Titik Panas Aktual', formatNumber(selectedDistrictRecord.actual_hotspot_count), 'text-white'],
                ].map(([label, value, toneCls]) => (
                  <div key={label} className="well-3d p-3.5">
                    <p className="text-xs font-normal text-zinc-400">{label}</p>
                    <p className={`mt-1.5 text-xl font-semibold ${toneCls}`}>
                      <CountUpText value={value} />
                    </p>
                  </div>
                ))}
              </div>

              <ContextualJourneyLinks
                compact
                keys={['model-performance', 'vulnerability', 'mitigation', 'climate']}
                title="Lanjutkan Penilaian Kerentanan & Mitigasi"
              />
            </div>

            <div className="shrink-0">
              <SpatialRadarGauge
                surface="dark"
                value={(selectedDistrictRecord.probability_high || 0) * 100}
                max={100}
                label="Skor Model AI"
                valueText={formatPercent(selectedDistrictRecord.probability_high)}
                sublabel="Ambang Tinggi 30,00%"
                tone="ember"
              />
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-zinc-400">
            Pilih kabupaten/kota pada peta prediksi atau tabel di atas untuk membaca skor probabilitas kelas Tinggi dan evaluasi aktualnya.
          </p>
        )}
      </RevealSection>
    </div>
  )
}
