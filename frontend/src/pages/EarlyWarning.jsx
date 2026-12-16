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
import HighlighterWipe from '../components/ui/HighlighterWipe'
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

export default function EarlyWarning({ embedded = false }) {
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

  const [islandScopeMode, setIslandScopeMode] = useState('full_year') // 'full_year' | 'selected_month'
  const [selectedIsland, setSelectedIsland] = useState('All')
  const [islandSearch, setIslandSearch] = useState('')
  const [highFilter, setHighFilter] = useState('any_high') // 'all' | 'any_high' | 'actual_high'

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
    <div className="space-y-6">
      {embedded ? (
        <div className="card-3d-ceramic p-4">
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
          highlightText="Aktual vs Prediksi Pulau"
          description="Menampilkan prediksi historis model XGBoost tahun 2025 serta perbandingan jumlah kejadian Aktual Tinggi dan Prediksi Tinggi di kabupaten/kota tiap pulau Indonesia."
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
      )}

      {/* RINGKASAN ARTI PREDIKSI & LEGENDA SEDERHANA */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#4F46E5] pl-3.5 py-1">
        <p className="text-xs leading-relaxed text-[#475569]">
          <strong className="text-[#0F172A]">Artinya ({formatMonth(activeMonth)} 2025):</strong>{' '}
          Model AI memetakan wilayah rawan tinggi 2 bulan lebih awal pada hasil uji historis 2025 (519 wilayah).
        </p>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[#15803D] ring-1 ring-[#86EFAC]/70">
            Rendah 0–1
          </span>
          <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[#B45309] ring-1 ring-[#FDE68A]">
            Sedang 2–16
          </span>
          <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[#DC2626] ring-1 ring-[#FECACA]">
            Tinggi ≥ 17 titik
          </span>
        </div>
      </div>

      {/* KONTROL TIMELINE BULAN 2025 & KELAS */}
      <div className="flex flex-col gap-3 border-y border-slate-200/80 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
            Bulan 2025:
          </span>
          <div className="flex flex-wrap gap-1">
            {MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonth(m)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition-all sm:px-3 ${
                  activeMonth === m
                    ? 'bg-[#EA580C] text-white shadow-xs'
                    : 'bg-white text-[#475569] ring-1 ring-slate-200/80 hover:text-[#0F172A]'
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
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'bg-white text-[#475569] ring-1 ring-slate-200 hover:text-[#0F172A]'
                }`}
              >
                {pill.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* KARTU KPI */}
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
            accent="#16A34A"
          />
          <StatCard
            title="Aktivitas Sedang"
            value={formatNumber(data.moderate)}
            description="Wilayah diprediksi 2–16 titik panas"
            accent="#D97706"
          />
          <StatCard
            title="Aktivitas Tinggi (Siaga)"
            value={formatNumber(data.high)}
            description="Wilayah diprediksi ≥ 17 titik panas"
            accent="#DC2626"
          />
          <StatCard
            variant="featured"
            featuredTone="indigo"
            title="Ketepatan Deteksi Bulan Ini"
            value={formatPercent(recall)}
            progress={(recall || 0) * 100}
            description={`${formatMonth(activeMonth)} 2025 · ${formatNumber(data.actual_high - data.missed_high)}/${formatNumber(data.actual_high)} kejadian Tinggi berhasil ditangkap`}
          />
        </RevealSection>
      ) : null}

      {/* PETA PREDIKSI + RINGKASAN PROPORSI & AKURASI BULANAN */}
      <RevealSection stagger={0.08} className="grid items-start gap-6 xl:grid-cols-12">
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

        <div className="space-y-5 xl:col-span-4">
          {summary.loading ? (
            <PanelSkeleton height={340} />
          ) : data ? (
            <>
              <div className="card-3d-ceramic min-w-0 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">
                      Sebaran <HighlighterWipe tone="red">Kelas Prediksi</HighlighterWipe>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#475569]">
                      {formatMonth(activeMonth)} 2025 · <CountUpText value={formatNumber(data.total_districts)} /> wilayah terhitung
                    </p>
                  </div>
                </div>

                {/* Stacked Proportional Bar + Donut */}
                {data.total_districts > 0 && (
                  <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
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

                <div className="relative mt-2 h-[190px]">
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
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                          borderRadius: '12px',
                          color: '#0F172A',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-xl font-extrabold text-[#0F172A]">
                      <CountUpText value={formatNumber(data.total_districts)} />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                      Wilayah
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {distribution.map((item) => {
                    const pct =
                      data.total_districts > 0
                        ? (item.value / data.total_districts) * 100
                        : 0
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <StatusBadge value={item.name} variant="activity" />
                          <span className="tabular-nums text-xs font-bold text-[#0F172A]">
                            {formatNumber(item.value)} ({pct.toFixed(1).replace('.', ',')}%)
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="card-3d-ceramic min-w-0 p-5">
                <h2 className="text-base font-bold text-[#0F172A]">
                  Evaluasi Aktual vs Prediksi Bulanan
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Kelas Tinggi pada {formatMonth(activeMonth)} 2025
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {[
                    ['Aktual Tinggi', data.actual_high, '#0F172A', 'bg-slate-50 border-slate-200'],
                    ['Terdeteksi Benar', data.actual_high - data.missed_high, '#16A34A', 'bg-[#F0FDF4] border-[#BBF7D0]'],
                    ['Tinggi Terlewat', data.missed_high, '#DC2626', 'bg-[#FEF2F2] border-[#FECACA]'],
                    ['Peringatan Palsu', data.false_high_alerts, '#D97706', 'bg-[#FFFBEB] border-[#FDE68A]'],
                  ].map(([label, value, color, cls]) => (
                    <div
                      key={label}
                      className={`rounded-xl border p-3 ${cls}`}
                    >
                      <p className="text-[11px] font-medium text-[#475569]">{label}</p>
                      <p className="mt-1 text-lg font-extrabold" style={{ color }}>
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

      {/* BAGIAN KHUSUS: AKTUAL TINGGI VS PREDIKSI TINGGI TIAP PULAU & DAFTAR KABUPATEN/KOTA */}
      <RevealSection className="card-3d-ceramic p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3 py-0.5 text-[11px] font-bold text-[#DC2626] ring-1 ring-[#FECACA]">
              Cakupan Seluruh Indonesia · Uji 2025
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-[#0F172A] sm:text-xl">
              Perbandingan <HighlighterWipe tone="red">Aktual Tinggi vs Prediksi Tinggi</HighlighterWipe> Tiap Pulau Indonesia
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Berdasarkan data nyata tahun 2025 (6.228 observasi kabupaten-bulan di 7 wilayah pulau utama). Klik pulau untuk menyaring daftar kabupaten/kota di bawahnya.
            </p>
          </div>

          <div className="well-3d inline-flex shrink-0 gap-1 p-1 text-xs">
            <button
              type="button"
              onClick={() => setIslandScopeMode('full_year')}
              className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
                islandScopeMode === 'full_year'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Sepanjang 2025 (12 Bln)
            </button>
            <button
              type="button"
              onClick={() => setIslandScopeMode('selected_month')}
              className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
                islandScopeMode === 'selected_month'
                  ? 'bg-[#EA580C] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Khusus {formatMonth(activeMonth)} 2025
            </button>
          </div>
        </div>

        {islandStats.loading ? (
          <div className="space-y-4">
            <PanelSkeleton height={290} />
            <TableSkeleton rows={5} />
          </div>
        ) : islandStats.error ? (
          <ErrorState message={islandStats.error} onRetry={islandStats.refetch} />
        ) : (
          <>
            {/* Grafik Perbandingan Aktual Tinggi vs Prediksi Tinggi per Pulau */}
            <div className="mt-5 h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={islands.filter((i) => i.island !== 'Non-Administratif')}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="island" stroke="#0F172A" fontSize={11} />
                  <YAxis stroke="#475569" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '12px',
                      color: '#0F172A',
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="actual_high"
                    name="Aktual Tinggi (≥17 hotspot)"
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="predicted_high"
                    name="Prediksi Tinggi AI"
                    fill="#EA580C"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="true_high"
                    name="Tepat Terdeteksi AI"
                    fill="#16A34A"
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Kartu Ringkasan Tiap Pulau */}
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
                          ? 'border-[#DC2626] bg-[#FEF2F2]/75 shadow-sm ring-1 ring-[#DC2626]/30'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0F172A]">
                          {isl.island}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#475569] ring-1 ring-slate-200">
                          {isl.district_count} kab/kota
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-lg bg-white p-1.5 ring-1 ring-[#FECACA]">
                          <p className="text-[10px] font-medium text-[#991B1B]">Aktual</p>
                          <p className="tabular-nums text-sm font-extrabold text-[#DC2626]">
                            <CountUpText value={formatNumber(isl.actual_high)} />
                          </p>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 ring-1 ring-[#FED7AA]">
                          <p className="text-[10px] font-medium text-[#9A3412]">Prediksi</p>
                          <p className="tabular-nums text-sm font-extrabold text-[#EA580C]">
                            <CountUpText value={formatNumber(isl.predicted_high)} />
                          </p>
                        </div>
                        <div className="rounded-lg bg-white p-1.5 ring-1 ring-[#BBF7D0]">
                          <p className="text-[10px] font-medium text-[#166534]">Tepat</p>
                          <p className="tabular-nums text-sm font-extrabold text-[#16A34A]">
                            <CountUpText value={formatNumber(isl.true_high)} />
                          </p>
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-[#475569]">
                        Total hotspot: <strong>{formatNumber(isl.actual_hotspot_count)}</strong> · Daya tangkap:{' '}
                        <strong>
                          {isl.recall_high != null ? formatPercent(isl.recall_high) : 'Tdk Tersedia'}
                        </strong>
                      </p>
                    </button>
                  )
                })}
            </div>

            {/* Filter & Pencarian Daftar Kabupaten/Kota Tiap Pulau */}
            <div className="well-3d mt-6 flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Sumatera', 'Kalimantan', 'Bali & Nusa Tenggara', 'Sulawesi', 'Jawa', 'Maluku', 'Papua'].map((islName) => (
                  <button
                    key={islName}
                    type="button"
                    onClick={() => setSelectedIsland(islName)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                      selectedIsland === islName
                        ? 'bg-[#0F172A] text-white shadow-xs'
                        : 'bg-white text-[#475569] ring-1 ring-slate-200 hover:text-[#0F172A]'
                    }`}
                  >
                    {islName === 'All' ? 'Semua Pulau' : islName}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5">
                  <Search size={13} className="text-[#475569]" />
                  <input
                    type="text"
                    value={islandSearch}
                    onChange={(e) => setIslandSearch(e.target.value)}
                    placeholder="Cari kabupaten/kota atau provinsi..."
                    className="w-44 bg-transparent text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none sm:w-52"
                  />
                </div>
                <select
                  aria-label="Filter kejadian tinggi"
                  value={highFilter}
                  onChange={(e) => setHighFilter(e.target.value)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                >
                  <option value="any_high">Ada Aktual/Prediksi Tinggi</option>
                  <option value="actual_high">Hanya Aktual Tinggi</option>
                  <option value="all">Tampilkan Semua Wilayah</option>
                </select>
              </div>
            </div>

            {/* Tabel Lengkap Daftar Kabupaten/Kota Tiap Pulau */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#475569]">
                    <th className="p-3">No</th>
                    <th className="p-3">Kabupaten / Kota</th>
                    <th className="p-3">Provinsi</th>
                    <th className="p-3">Pulau</th>
                    <th className="p-3 text-right text-[#DC2626]">
                      {islandScopeMode === 'full_year' ? 'Aktual Tinggi (Bln)' : 'Aktual Tinggi'}
                    </th>
                    <th className="p-3 text-right text-[#EA580C]">
                      {islandScopeMode === 'full_year' ? 'Prediksi Tinggi (Bln)' : 'Prediksi Tinggi'}
                    </th>
                    <th className="p-3 text-right text-[#16A34A]">Tepat Tinggi</th>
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
                        className={`cursor-pointer border-b border-slate-100 transition-colors ${
                          isSelected ? 'bg-[#FFF7ED]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="tabular-nums p-3 text-[#475569]">{idx + 1}</td>
                        <td className="p-3 font-semibold text-[#0F172A]">{item.district_name}</td>
                        <td className="p-3 text-[#475569]">{item.province_name || 'Tidak Tersedia'}</td>
                        <td className="p-3">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                            {item.island}
                          </span>
                        </td>
                        <td className="tabular-nums p-3 text-right font-bold text-[#DC2626]">
                          {formatNumber(item.actual_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-bold text-[#EA580C]">
                          {formatNumber(item.predicted_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-bold text-[#16A34A]">
                          {formatNumber(item.true_high)}
                        </td>
                        <td className="tabular-nums p-3 text-right text-[#0F172A]">
                          {formatNumber(item.actual_hotspot_count)}
                        </td>
                        <td className="tabular-nums p-3 text-right font-semibold text-[#4F46E5]">
                          {formatPercent(item.probability_high)}
                        </td>
                      </tr>
                    )
                  })}
                  {islandDistricts.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-[#475569]">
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

      {/* DETAIL PREDIKSI WILAYAH TERPILIH (BERSIH PUTIH) */}
      <RevealSection className="card-3d-ceramic border-t-4 border-t-[#EA580C] p-5 text-[#0F172A] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
              Detail Wilayah Terpilih
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#0F172A]">
              {selectedDistrictRecord
                ? selectedDistrictRecord.district_name
                : 'Klik Peta atau Daftar Wilayah'}
            </h2>
          </div>
          {districtId && (
            <button
              type="button"
              onClick={() => selectDistrict(null)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
            >
              Hapus Pilihan Wilayah
            </button>
          )}
        </div>

        {selectedDistrictRecord ? (
          <div className="mt-4 flex flex-col gap-5 xl:flex-row xl:items-center">
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#475569]">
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
                  ['Prediksi AI', formatActivityLabel(selectedDistrictRecord.predicted_label), 'text-[#EA580C]'],
                  ['Kondisi Aktual', formatActivityLabel(selectedDistrictRecord.actual_label), 'text-[#0F172A]'],
                  ['Skor Kelas Tinggi', formatPercent(selectedDistrictRecord.probability_high), 'text-[#DC2626]'],
                  ['Titik Panas Aktual', formatNumber(selectedDistrictRecord.actual_hotspot_count), 'text-[#0F172A]'],
                ].map(([label, value, toneCls]) => (
                  <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                    <p className="text-xs font-medium text-[#475569]">{label}</p>
                    <p className={`mt-1.5 text-xl font-extrabold ${toneCls}`}>
                      <CountUpText value={value} />
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <ContextualJourneyLinks
                  compact
                  keys={['model-performance', 'vulnerability', 'mitigation', 'climate']}
                  title="Lanjutkan Penilaian Kerentanan & Mitigasi Wilayah Ini"
                />
              </div>
            </div>

            <div className="shrink-0">
              <SpatialRadarGauge
                surface="light"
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
          <p className="mt-2 text-xs text-[#475569] sm:text-sm">
            Klik poligon pada peta atau baris kabupaten/kota pada tabel pulau di atas untuk melihat perbandingan status aktual vs prediksi wilayah tersebut.
          </p>
        )}
      </RevealSection>
    </div>
  )
}
