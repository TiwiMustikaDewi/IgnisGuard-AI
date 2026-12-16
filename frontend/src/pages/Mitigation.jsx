import { useCallback, useMemo } from 'react'
import { Download } from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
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

import MitigationMap from '../components/maps/MitigationMap'

import useApi from '../hooks/useApi'
import { useBoundaries, useMergedGeoJson } from '../hooks/useBoundaries'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import {
  formatNumber,
  formatPercent,
  formatMonth,
  formatCompact,
  priorityColors,
  formatActivityLabel,
  formatPriorityLabel,
} from '../utils/formatters'

const TOOLTIP = {
  backgroundColor: 'rgba(15, 18, 26, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#F4F4F5',
}

const PRIORITY_PILLS = [
  { value: 'All', label: 'Semua Prioritas' },
  { value: 'Critical', label: 'Kritis' },
  { value: 'High', label: 'Tinggi' },
  { value: 'Moderate', label: 'Sedang' },
  { value: 'Low', label: 'Rendah' },
]

export default function Mitigation({ embedded = false, hideFilterBar = false }) {
  const {
    effectivePredictionMonth: activeMonth,
    mitigationPriority,
    province,
    districtId,
    selectedDistrictMeta,
    setMitigationPriority,
    selectDistrict,
  } = useAnalyticalContext()

  const boundaries = useBoundaries()

  const summary = useApi('/api/mitigation/summary', {
    month: activeMonth,
    province,
    district_id: districtId,
  })
  const distribution = useApi('/api/mitigation/distribution', {
    month: activeMonth,
    province,
    district_id: districtId,
  })
  const mapAttributes = useApi(
    '/api/mitigation/map-attributes',
    { month: activeMonth },
    { keepPreviousData: false },
  )
  const districts = useApi('/api/mitigation/districts', {
    month: activeMonth,
    priority: mitigationPriority === 'All' ? undefined : mitigationPriority,
    province,
    district_id: districtId,
    limit: 50,
  })
  const recommendations = useApi(
    '/api/mitigation/recommendations',
    {},
    { ttlMs: 30 * 60 * 1000 },
  )
  const methodology = useApi(
    '/api/mitigation/methodology',
    {},
    { ttlMs: 30 * 60 * 1000 },
  )

  const data = summary.data
  const distributionData = useMemo(
    () =>
      (distribution.data || []).map((item) => ({
        ...item,
        label: formatPriorityLabel(item.priority),
      })),
    [distribution.data],
  )
  const matrix = useMemo(
    () => methodology.data?.priority_matrix || [],
    [methodology.data],
  )
  const thresholds = methodology.data?.demographic_thresholds
  const allDistrictRecords = useMemo(
    () => mapAttributes.data?.districts || [],
    [mapAttributes.data],
  )

  const selectedDistrictRecord = useMemo(() => {
    if (!districtId) return null
    return (
      allDistrictRecords.find(
        (item) => String(item.district_id) === String(districtId),
      ) || null
    )
  }, [allDistrictRecords, districtId])

  const mapProperties = useCallback((baseProps, record) => {
    if (record) {
      return { ...baseProps, ...record }
    }
    return {
      ...baseProps,
      mitigation_priority: 'Unavailable',
      population_total: null,
      population_matched: false,
    }
  }, [])

  const mapMetadata = useMemo(
    () => mapAttributes.data?.metadata || { year: 2025, month: activeMonth },
    [mapAttributes.data, activeMonth],
  )

  const mergedGeoJson = useMergedGeoJson(
    boundaries.data,
    allDistrictRecords,
    mapProperties,
    mapMetadata,
  )

  function exportCSV() {
    const rows = districts.data || []
    if (!rows.length) return

    const columns = [
      'district_name',
      'province_name',
      'target_year',
      'target_month',
      'predicted_label',
      'probability_high',
      'population_total',
      'vulnerable_population',
      'demographic_class',
      'mitigation_priority',
      'recommended_action',
      'urgency',
    ]

    const escape = (value) => {
      let text = String(value ?? '')
      if (/^[=+\-@\t\r]/.test(text)) {
        text = "'" + text
      }
      return `"${text.replaceAll('"', '""')}"`
    }

    const csv = [
      columns.join(','),
      ...rows.map((row) =>
        columns.map((column) => escape(row[column])).join(','),
      ),
    ].join('\n')

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ignisguard_mitigasi_2025_${activeMonth}_${mitigationPriority}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="space-y-5">
      {hideFilterBar ? (
        <div className="glass-bento flex flex-wrap items-center justify-between gap-2.5 px-4 py-3">
          <span className="text-xs text-zinc-400">
            Evaluasi Bulan: <strong className="font-semibold text-white">{formatMonth(activeMonth)} 2025</strong>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRIORITY_PILLS.map((pill) => {
              const active = mitigationPriority === pill.value
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => setMitigationPriority(pill.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'glass-nav-pill-active font-semibold text-white'
                      : 'border border-white/10 bg-white/[0.04] text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {pill.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : embedded ? (
        <div className="glass-bento p-4">
          <RegionFilterControls
            showYear
            yearLocked2025
            showMonth
            monthRequired
            showPriority
            showProvince
            showDistrict
          />
        </div>
      ) : (
        <PageHeader
          eyebrow="07 · Dukungan Keputusan Mitigasi"
          title="Prioritas & Rekomendasi"
          accentText="Mitigasi Wilayah"
          accentTone="danger"
          description="Memadukan prediksi aktivitas hotspot 2025 dan tingkat kerentanan penduduk menjadi prioritas tindakan."
        >
          <RegionFilterControls
            showYear
            yearLocked2025
            showMonth
            monthRequired
            showPriority
            showProvince
            showDistrict
          />
        </PageHeader>
      )}

      {summary.loading ? (
        <KpiGridSkeleton count={4} />
      ) : summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : data ? (
        <RevealSection
          stagger={0.07}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            variant="featured"
            featuredTone="danger"
            title="Prioritas Kritis"
            value={formatNumber(data.critical_priority)}
            description="Koordinasi mitigasi prioritas utama"
          />
          <StatCard
            title="Prioritas Tinggi"
            value={formatNumber(data.high_priority)}
            description="Verifikasi titik panas prioritas"
            accent="#F97316"
          />
          <StatCard
            title="Prioritas Sedang"
            value={formatNumber(data.moderate_priority)}
            description="Peningkatan kesiapsiagaan"
            accent="#F59E0B"
          />
          <StatCard
            title="Prioritas Rendah"
            value={formatNumber(data.low_priority)}
            badge={
              data.unavailable_priority > 0
                ? `${data.unavailable_priority} Non-BPS`
                : undefined
            }
            description="Pemantauan rutin berkala"
            accent="#22C55E"
          />
        </RevealSection>
      ) : null}

      <RevealSection stagger={0.08} className="grid items-start gap-5 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-4">
          {summary.loading || distribution.loading ? (
            <PanelSkeleton height={340} />
          ) : data ? (
            <>
              <div className="glass-bento min-w-0 p-5">
                <h3 className="text-[15.5px] font-semibold text-white">
                  Sebaran{' '}
                  <span className="title-accent-ember ml-1">Prioritas Mitigasi</span>
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Total <CountUpText value={formatNumber(data.total_features)} /> wilayah cakupan aktif
                </p>

                {data.total_features > 0 && (
                  <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    {distributionData.map((item) => {
                      const pct = (item.district_count / data.total_features) * 100
                      if (pct <= 0) return null
                      return (
                        <div
                          key={item.priority}
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              priorityColors[item.priority] || priorityColors.Unavailable,
                          }}
                        />
                      )
                    })}
                  </div>
                )}

                <div className="relative mt-2 h-[185px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distributionData.filter((d) => d.district_count > 0)}
                        dataKey="district_count"
                        nameKey="label"
                        innerRadius={50}
                        outerRadius={74}
                        paddingAngle={3}
                        stroke="none"
                        isAnimationActive={false}
                      >
                        {distributionData
                          .filter((d) => d.district_count > 0)
                          .map((item) => (
                            <Cell
                              key={item.priority}
                              fill={
                                priorityColors[item.priority] || priorityColors.Unavailable
                              }
                            />
                          ))}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="tabular-nums text-xl font-semibold text-white">
                      <CountUpText value={formatNumber(data.total_features)} />
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Wilayah
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {distributionData.map((item) => {
                    const pct =
                      data.total_features > 0
                        ? (item.district_count / data.total_features) * 100
                        : 0
                    return (
                      <div
                        key={item.priority}
                        className="flex items-center justify-between border-b border-white/6 py-1.5 last:border-b-0"
                      >
                        <StatusBadge value={item.priority} variant="priority" />
                        <span className="tabular-nums text-xs font-medium text-zinc-200">
                          {formatNumber(item.district_count)} ({pct.toFixed(1).replace('.', ',')}%)
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="glass-bento min-w-0 p-5">
                <h3 className="text-[15.5px] font-semibold text-white">
                  Populasi Wilayah Tinggi &amp; Kritis
                </h3>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                  {[
                    ['Total (Kritis)', data.critical_population, 'text-red-400'],
                    ['Rentan (Kritis)', data.critical_vulnerable_population, 'text-red-300'],
                    ['Total (Tinggi/Kritis)', data.priority_population, 'text-orange-400'],
                    ['Rentan (Tinggi/Kritis)', data.priority_vulnerable_population, 'text-orange-300'],
                  ].map(([label, value, colorCls]) => (
                    <div key={label} className="well-3d p-3">
                      <p className="text-[11px] text-zinc-400">{label}</p>
                      <p className={`tabular-nums mt-1 text-lg font-semibold ${colorCls}`}>
                        <CountUpText value={formatCompact(value)} />
                      </p>
                      <p className="tabular-nums text-[10px] text-zinc-500">
                        {formatNumber(value)} jiwa
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="xl:col-span-8">
          {boundaries.error || mapAttributes.error ? (
            <ErrorState
              message={boundaries.error || mapAttributes.error}
              onRetry={() => {
                boundaries.refetch()
                mapAttributes.refetch()
              }}
            />
          ) : boundaries.loading ||
            mapAttributes.loading ||
            !mapAttributes.data ||
            !mergedGeoJson ? (
            <MapSkeleton title="Memuat peta prioritas mitigasi..." />
          ) : (
            <MitigationMap
              data={mergedGeoJson}
              month={activeMonth}
              priorityFilter={mitigationPriority}
              provinceFilter={province}
              selectedDistrictId={districtId}
              selectedDistrictMeta={selectedDistrictMeta}
              onSelect={(props) => selectDistrict(props)}
              isRefreshing={mapAttributes.isFetching}
            />
          )}
        </div>
      </RevealSection>

      {/* REKOMENDASI WILAYAH TERPILIH */}
      <RevealSection className="glass-bento-ember p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-[0.07em] text-orange-400">
              Rekomendasi Mitigasi Wilayah
            </p>
            <h3 className="mt-0.5 text-[17px] font-semibold text-white">
              {selectedDistrictRecord
                ? selectedDistrictRecord.district_name
                : 'Klik Peta atau Daftar Prioritas'}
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
          <>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-400">
                {selectedDistrictRecord.province_name || 'Data populasi BPS tidak tersedia'} ·{' '}
                {formatMonth(activeMonth)} 2025
              </p>
              <StatusBadge
                value={selectedDistrictRecord.mitigation_priority}
                variant="priority"
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Prediksi Aktivitas', formatActivityLabel(selectedDistrictRecord.predicted_label), 'text-orange-300'],
                [
                  'Skor Kelas Tinggi',
                  selectedDistrictRecord.probability_high == null
                    ? 'Tidak Tersedia'
                    : formatPercent(selectedDistrictRecord.probability_high),
                  'text-red-400',
                ],
                ['Kelas Demografi', formatActivityLabel(selectedDistrictRecord.demographic_class), 'text-indigo-300'],
                [
                  'Penduduk Rentan',
                  selectedDistrictRecord.vulnerable_population == null
                    ? 'Tidak Tersedia'
                    : formatNumber(selectedDistrictRecord.vulnerable_population),
                  'text-white',
                ],
              ].map(([label, value, toneCls]) => (
                <div key={label} className="well-3d p-3.5">
                  <p className="text-xs text-zinc-400">{label}</p>
                  <p className={`mt-1.5 text-xl font-semibold ${toneCls}`}>
                    <CountUpText value={value} />
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 sm:p-5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-orange-300">
                Tindakan yang Disarankan · Urgensi: {selectedDistrictRecord.urgency}
              </p>
              <h4 className="mt-1 text-[16px] font-semibold text-white">
                {selectedDistrictRecord.recommended_action}
              </h4>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[13px] text-zinc-300">
                {(selectedDistrictRecord.recommendations || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <ContextualJourneyLinks
              compact
              keys={['early-warning', 'vulnerability', 'climate', 'geospatial']}
              title="Tinjau Bukti Pendukung Wilayah Ini"
            />
          </>
        ) : (
          <p className="mt-2 text-[13px] text-zinc-400">
            Klik wilayah di peta atau baris pada tabel peringkat di bawah untuk menampilkan langkah mitigasi spesifik.
          </p>
        )}
      </RevealSection>

      {/* TABEL PERINGKAT PRIORITAS & EKSPOR CSV */}
      {districts.loading ? (
        <TableSkeleton rows={6} />
      ) : districts.error ? (
        <ErrorState message={districts.error} onRetry={districts.refetch} />
      ) : (
        <RevealSection className="glass-bento p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-[17px] font-semibold text-white">
                Daftar Peringkat{' '}
                <span className="title-accent-ember ml-1">Prioritas Wilayah</span>
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Maksimal 50 wilayah sesuai filter aktif · Diurutkan dari prioritas tertinggi dan populasi rentan
              </p>
            </div>

            <button
              type="button"
              onClick={exportCSV}
              disabled={!districts.data?.length}
              className="btn-3d-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-medium disabled:opacity-40"
            >
              <Download size={14} />
              Unduh CSV ({districts.data?.length || 0} baris)
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium text-zinc-400">
                  {[
                    'No',
                    'Kabupaten / Kota',
                    'Provinsi',
                    'Prediksi',
                    'Penduduk Rentan',
                    'Prioritas',
                    'Tindakan Disarankan',
                  ].map((label) => (
                    <th key={label} className="p-3">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(districts.data || []).map((item, index) => {
                  const isSelected = String(item.district_id) === String(districtId)
                  return (
                    <tr
                      key={item.district_id}
                      onClick={() => selectDistrict(item)}
                      className={`cursor-pointer border-b border-white/6 transition-colors ${
                        isSelected ? 'bg-orange-500/15' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <td className="tabular-nums p-3 text-zinc-500">{index + 1}</td>
                      <td className="p-3 font-medium text-zinc-100">
                        {item.district_name}
                      </td>
                      <td className="p-3 text-zinc-400">
                        {item.province_name || 'Tidak Tersedia'}
                      </td>
                      <td className="p-3">
                        <StatusBadge value={item.predicted_label} variant="activity" />
                      </td>
                      <td className="tabular-nums p-3 text-zinc-200">
                        {item.vulnerable_population == null
                          ? 'Tidak Tersedia'
                          : formatNumber(item.vulnerable_population)}
                      </td>
                      <td className="p-3">
                        <StatusBadge
                          value={item.mitigation_priority}
                          variant="priority"
                        />
                      </td>
                      <td className="p-3 text-xs text-zinc-400">
                        {item.recommended_action}
                      </td>
                    </tr>
                  )
                })}

                {!districts.data?.length && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-zinc-500">
                      Tidak ada wilayah yang cocok dengan filter aktif.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </RevealSection>
      )}

      {/* MATRIKS KEPUTUSAN INTERAKTIF & PANDUAN TINDAKAN */}
      <RevealSection stagger={0.08} className="grid items-start gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <div className="glass-bento p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[16.5px] font-semibold text-white">
                  Matriks Keputusan Mitigasi Interaktif
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Prediksi Aktivitas Hotspot × Tertil Demografi · Klik sel untuk memfilter prioritas
                </p>
              </div>
              {mitigationPriority !== 'All' && (
                <button
                  type="button"
                  onClick={() => setMitigationPriority('All')}
                  className="btn-3d-pill px-3 py-1 text-xs font-medium"
                >
                  Tampilkan Semua
                </button>
              )}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-separate border-spacing-2 text-center">
                <thead>
                  <tr>
                    <th className="p-2 text-xs font-medium text-zinc-400">
                      Aktivitas \ Demografi
                    </th>
                    {['Low', 'Moderate', 'High'].map((item) => (
                      <th key={item} className="p-2 text-xs font-medium text-zinc-400">
                        {formatActivityLabel(item)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['High', 'Moderate', 'Low'].map((activity) => (
                    <tr key={activity}>
                      <th className="p-2 text-xs font-medium text-zinc-200">
                        {formatActivityLabel(activity)}
                      </th>
                      {['Low', 'Moderate', 'High'].map((demographic) => {
                        const result = matrix.find(
                          (item) =>
                            item.predicted_activity === activity &&
                            item.demographic_class === demographic,
                        )?.mitigation_priority
                        const c = priorityColors[result] || priorityColors.Unavailable
                        const isActiveFilter =
                          result && mitigationPriority === result
                        return (
                          <td
                            key={demographic}
                            onClick={() => {
                              if (result) {
                                setMitigationPriority(
                                  mitigationPriority === result ? 'All' : result,
                                )
                              }
                            }}
                            className={`h-13 cursor-pointer rounded-xl text-[13px] font-semibold transition-transform hover:scale-[1.03] ${
                              isActiveFilter ? 'ring-2 ring-orange-400' : ''
                            }`}
                            style={{
                              backgroundColor: `${c}28`,
                              color: '#FFFFFF',
                              border: `1px solid ${c}60`,
                            }}
                          >
                            {formatPriorityLabel(result)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {thresholds && (
              <div className="well-3d mt-4 p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-400">
                  Ambang Tertil Nasional Penduduk Rentan (514 Kab/Kota)
                </p>
                <div className="mt-2.5 grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="font-medium text-emerald-400">Rendah</span>
                    <p className="tabular-nums mt-0.5 font-medium text-zinc-200">
                      ≤ {formatNumber(thresholds.low_threshold)} jiwa
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-amber-400">Sedang</span>
                    <p className="tabular-nums mt-0.5 font-medium text-zinc-200">
                      {formatNumber(thresholds.low_threshold)} –{' '}
                      {formatNumber(thresholds.high_threshold)} jiwa
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-red-400">Tinggi</span>
                    <p className="tabular-nums mt-0.5 font-medium text-zinc-200">
                      &gt; {formatNumber(thresholds.high_threshold)} jiwa
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="glass-bento border-amber-500/25 p-5">
            <h4 className="text-sm font-semibold text-amber-300">
              Batasan Pendukung Keputusan
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Prioritas mitigasi merupakan heuristik analitik yang menggabungkan evaluasi historis 2025 dengan jumlah penduduk rentan BPS 2025 untuk perencanaan riset, serta wajib diverifikasi dengan kondisi lapangan setempat.
            </p>
          </div>
        </div>

        <div className="glass-bento p-5 sm:p-6">
          <h3 className="text-[16.5px] font-semibold text-white">
            Panduan Tindakan Per Kategori Prioritas
          </h3>

          <div className="mt-4 grid gap-3">
            {(recommendations.data || []).map((item) => (
              <div
                key={item.priority}
                className="well-3d p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge value={item.priority} variant="priority" />
                  <span className="text-xs text-zinc-400">
                    Urgensi: {item.urgency}
                  </span>
                </div>
                <h4 className="mt-2 text-[14px] font-semibold text-white">
                  {item.action}
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-zinc-400">
                  {(item.steps || item.recommendations || []).map((step, sIdx) => (
                    <li key={sIdx}>{step}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>
    </div>
  )
}
