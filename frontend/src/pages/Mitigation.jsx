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
  backgroundColor: 'rgba(255,255,255,0.96)',
  border: '1px solid #E2E8F0',
  borderRadius: '14px',
  color: '#0F172A',
}

export default function Mitigation({ embedded = false }) {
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
  const mapAttributes = useApi('/api/mitigation/map-attributes', {
    month: activeMonth,
  })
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
    <div className="space-y-6">
      {embedded ? (
        <div className="ios-card p-4">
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
          highlightText="Mitigasi Wilayah"
          description="Memadukan hasil prediksi aktivitas hotspot tahun 2025 dan tingkat kerentanan penduduk rentan menjadi klasifikasi prioritas tindakan mitigasi."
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

      <div className="border-l-4 border-[#DC2626] pl-3.5 py-0.5">
        <p className="text-xs leading-relaxed text-[#475569]">
          <strong className="text-[#0F172A]">Artinya ({formatMonth(activeMonth)} 2025):</strong>{' '}
          Menggabungkan bahaya api AI + kerentanan warga untuk menentukan prioritas tindakan. Wilayah prediksi Tinggi dengan anak/lansia banyak masuk prioritas <strong className="text-[#DC2626]">Kritis</strong> (perencanaan riset, bukan perintah darurat resmi).
        </p>
      </div>

      {/* KARTU KPI PRIORITAS */}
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
            accent="#EA580C"
          />
          <StatCard
            title="Prioritas Sedang"
            value={formatNumber(data.moderate_priority)}
            description="Peningkatan kesiapsiagaan"
            accent="#D97706"
          />
          <StatCard
            title="Prioritas Rendah"
            value={formatNumber(data.low_priority)}
            badge={
              data.unavailable_priority > 0
                ? `${data.unavailable_priority} Tanpa Data BPS`
                : undefined
            }
            description="Pemantauan rutin"
            accent="#16A34A"
          />
        </RevealSection>
      ) : null}

      {/* SPLIT COMMAND LAYOUT: SEBARAN & POPULASI KIRI + PETA PRIORITAS KANAN */}
      <RevealSection stagger={0.08} className="grid items-start gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-4">
          {summary.loading || distribution.loading ? (
            <PanelSkeleton height={340} />
          ) : data ? (
            <>
              <div className="card-3d-ceramic min-w-0 p-5">
                <h2 className="text-base font-bold text-[#0F172A]">
                  Sebaran <HighlighterWipe tone="red">Prioritas Mitigasi</HighlighterWipe>
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Total <CountUpText value={formatNumber(data.total_features)} /> wilayah pada cakupan aktif
                </p>

                {/* Batang Proporsi Warna Simbolik + Donut Ring ber-Label Tengah */}
                {data.total_features > 0 && (
                  <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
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
                    <span className="text-xl font-extrabold text-[#0F172A]">
                      <CountUpText value={formatNumber(data.total_features)} />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                      Wilayah
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {distributionData.map((item) => {
                    const pct =
                      data.total_features > 0
                        ? (item.district_count / data.total_features) * 100
                        : 0
                    return (
                      <div
                        key={item.priority}
                        className="flex items-center justify-between border-b border-slate-100 py-1.5 last:border-b-0"
                      >
                        <StatusBadge value={item.priority} variant="priority" />
                        <span className="tabular-nums text-xs font-bold text-[#0F172A]">
                          {formatNumber(item.district_count)} ({pct.toFixed(1).replace('.', ',')}%)
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="ios-card min-w-0 p-5">
                <h2 className="text-base font-bold text-[#0F172A]">
                  Penduduk pada Prioritas Tinggi &amp; Kritis
                </h2>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  {[
                    ['Total (Kritis)', data.critical_population, '#DC2626'],
                    [
                      'Rentan (Kritis)',
                      data.critical_vulnerable_population,
                      '#DC2626',
                    ],
                    ['Total (Tinggi/Kritis)', data.priority_population, '#EA580C'],
                    [
                      'Rentan (Tinggi/Kritis)',
                      data.priority_vulnerable_population,
                      '#EA580C',
                    ],
                  ].map(([label, value, color]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-3"
                    >
                      <p className="text-[11px] font-medium text-[#475569]">{label}</p>
                      <p className="mt-1 text-lg font-bold" style={{ color }}>
                        <CountUpText value={formatCompact(value)} />
                      </p>
                      <p className="tabular-nums text-[10px] text-[#475569]">
                        {formatNumber(value)} jiwa
                      </p>
                    </div>
                  ))}
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-[#475569]">
                  Angka penduduk adalah proksi demografi wilayah administratif, bukan jumlah warga terpapar asap langsung.
                </p>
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
          ) : boundaries.loading || !mergedGeoJson ? (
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

      {/* REKOMENDASI WILAYAH TERPILIH (BERSIH PUTIH) */}
      <RevealSection className="card-3d-ceramic border-t-4 border-t-[#DC2626] p-6 text-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
              Rekomendasi Mitigasi Wilayah
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#0F172A]">
              {selectedDistrictRecord
                ? selectedDistrictRecord.district_name
                : 'Klik Peta atau Daftar Prioritas'}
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
          <>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569] sm:text-sm">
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
                ['Prediksi Aktivitas', formatActivityLabel(selectedDistrictRecord.predicted_label), 'text-[#EA580C]'],
                [
                  'Skor Kelas Tinggi',
                  selectedDistrictRecord.probability_high == null
                    ? 'Tidak Tersedia'
                    : formatPercent(selectedDistrictRecord.probability_high),
                  'text-[#DC2626]',
                ],
                ['Kelas Demografi', formatActivityLabel(selectedDistrictRecord.demographic_class), 'text-[#4F46E5]'],
                [
                  'Penduduk Rentan',
                  selectedDistrictRecord.vulnerable_population == null
                    ? 'Tidak Tersedia'
                    : formatNumber(selectedDistrictRecord.vulnerable_population),
                  'text-[#0F172A]',
                ],
              ].map(([label, value, toneCls]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                >
                  <p className="text-xs font-medium text-[#475569]">{label}</p>
                  <p className={`mt-1.5 text-xl font-extrabold ${toneCls}`}>
                    <CountUpText value={value} />
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-5 text-[#0F172A]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2410C]">
                Tindakan yang Disarankan
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#0F172A]">
                {selectedDistrictRecord.recommended_action}
              </h3>
              <p className="mt-1 text-xs font-semibold text-[#C2410C]">
                Tingkat Urgensi: {selectedDistrictRecord.urgency}
              </p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#334155]">
                {(selectedDistrictRecord.recommendations || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <ContextualJourneyLinks
                compact
                keys={['early-warning', 'vulnerability', 'climate', 'geospatial']}
                title="Tinjau Kembali Bukti Pendukung Wilayah Ini"
              />
            </div>
          </>
        ) : (
          <p className="mt-2.5 text-sm text-[#475569]">
            Klik salah satu wilayah di peta atau baris pada tabel peringkat prioritas di bawah untuk menampilkan langkah mitigasi yang disarankan.
          </p>
        )}
      </RevealSection>

      {/* TABEL PERINGKAT PRIORITAS & EKSPOR CSV */}
      {districts.loading ? (
        <TableSkeleton rows={6} />
      ) : districts.error ? (
        <ErrorState message={districts.error} onRetry={districts.refetch} />
      ) : (
        <RevealSection className="card-3d-ceramic p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Daftar Peringkat <HighlighterWipe tone="amber">Prioritas Wilayah</HighlighterWipe>
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                Maksimal 50 wilayah sesuai filter aktif · Diurutkan dari prioritas tertinggi, skor kelas Tinggi, dan penduduk rentan
              </p>
            </div>

            <button
              type="button"
              onClick={exportCSV}
              disabled={!districts.data?.length}
              className="btn-3d-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold disabled:opacity-40"
            >
              <Download size={15} />
              Unduh CSV ({districts.data?.length || 0} baris)
            </button>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-semibold text-[#475569]">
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
                      className={`cursor-pointer border-b border-slate-100 transition-colors ${
                        isSelected ? 'bg-[#FFF7ED]' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="tabular-nums p-3 text-[#475569]">{index + 1}</td>
                      <td className="p-3 font-semibold text-[#0F172A]">
                        {item.district_name}
                      </td>
                      <td className="p-3 text-[#475569]">
                        {item.province_name || 'Tidak Tersedia'}
                      </td>
                      <td className="p-3">
                        <StatusBadge value={item.predicted_label} variant="activity" />
                      </td>
                      <td className="tabular-nums p-3 text-[#0F172A]">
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
                      <td className="p-3 text-xs text-[#475569]">
                        {item.recommended_action}
                      </td>
                    </tr>
                  )
                })}

                {!districts.data?.length && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#475569]">
                      Tidak ada wilayah yang cocok dengan filter aktif.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </RevealSection>
      )}

      {/* MATRIKS KEPUTUSAN INTERAKTIF & PANDUAN TINDAKAN (RAPAT TANPA RUANG KOSONG) */}
      <RevealSection stagger={0.08} className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <div className="card-3d-ceramic p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Matriks Keputusan Mitigasi Interaktif
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Prediksi Aktivitas Hotspot × Tertil Demografi · Klik sel untuk memfilter prioritas
                </p>
              </div>
              {mitigationPriority !== 'All' && (
                <button
                  type="button"
                  onClick={() => setMitigationPriority('All')}
                  className="btn-3d-pill px-3 py-1 text-xs font-semibold"
                >
                  Tampilkan Semua
                </button>
              )}
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-separate border-spacing-2 text-center">
                <thead>
                  <tr>
                    <th className="p-2 text-xs font-semibold text-[#475569]">
                      Aktivitas \ Demografi
                    </th>
                    {['Low', 'Moderate', 'High'].map((item) => (
                      <th key={item} className="p-2 text-xs font-semibold text-[#475569]">
                        {formatActivityLabel(item)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {['High', 'Moderate', 'Low'].map((activity) => (
                    <tr key={activity}>
                      <th className="p-2 text-sm font-bold text-[#0F172A]">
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
                            className={`h-14 cursor-pointer rounded-2xl text-sm font-bold transition-transform hover:scale-[1.03] ${
                              isActiveFilter ? 'ring-2 ring-[#0F172A] ring-offset-2' : ''
                            }`}
                            style={{
                              backgroundColor: `${c}1D`,
                              color: c,
                              border: `1px solid ${c}4D`,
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
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  Ambang Tertil Nasional Penduduk Rentan (514 Kab/Kota)
                </p>
                <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="font-bold text-[#16A34A]">Rendah</span>
                    <p className="tabular-nums mt-1 font-semibold text-[#0F172A]">
                      ≤ {formatNumber(thresholds.low_threshold)} jiwa
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-[#D97706]">Sedang</span>
                    <p className="tabular-nums mt-1 font-semibold text-[#0F172A]">
                      {formatNumber(thresholds.low_threshold)} –{' '}
                      {formatNumber(thresholds.high_threshold)} jiwa
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-[#DC2626]">Tinggi</span>
                    <p className="tabular-nums mt-1 font-semibold text-[#0F172A]">
                      &gt; {formatNumber(thresholds.high_threshold)} jiwa
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {data && (
            <>
              <div className="card-3d-ceramic p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Cakupan Data Mitigasi
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[
                    ['Total Fitur Wilayah', data.total_features],
                    ['Terpadankan BPS', data.matched_districts],
                    ['Tanpa Data BPS', data.unavailable_priority],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-[#475569]">{label}</p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        <CountUpText value={formatNumber(value)} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Batasan Pendukung Keputusan
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-[#78350F]">
                  Prioritas mitigasi merupakan hasil aturan heuristik yang menggabungkan evaluasi historis 2025 dengan jumlah penduduk rentan. Matriks ini belum divalidasi sebagai indeks risiko resmi penanggulangan bencana dan wajib diverifikasi bersama kondisi lapangan setempat.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="card-3d-ceramic p-6">
          <h2 className="text-lg font-bold text-[#0F172A]">
            Panduan Tindakan Per Kategori Prioritas
          </h2>

          <div className="mt-5 grid gap-3">
            {(recommendations.data || []).map((item) => (
              <div
                key={item.priority}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge value={item.priority} variant="priority" />
                  <span className="text-xs font-medium text-[#475569]">
                    Urgensi: {item.urgency}
                  </span>
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-[#0F172A]">
                  {item.action}
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#475569]">
                  {(item.recommendations || []).map((rec, idx) => (
                    <li key={idx}>{rec}</li>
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
