import { useCallback, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import CountUpText from '../components/ui/CountUpText'
import RevealSection from '../components/ui/RevealSection'
import ErrorState from '../components/ui/ErrorState'
import RegionFilterControls from '../components/ui/RegionFilterControls'
import ContextualJourneyLinks from '../components/ui/ContextualJourneyLinks'
import { KpiGridSkeleton, MapSkeleton, TableSkeleton } from '../components/ui/Skeleton'

import HotspotMap from '../components/maps/HotspotMap'

import useApi from '../hooks/useApi'
import { useBoundaries, useMergedGeoJson } from '../hooks/useBoundaries'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import { formatNumber, formatMonth, formatDecimal } from '../utils/formatters'

const LAYER_OPTIONS = [
  { id: 'hotspot', label: 'Titik Panas VIIRS', activeClass: 'bg-red-500/25 text-red-200 border border-red-400/45' },
  { id: 'drought_soil', label: 'Kekeringan Tanah', activeClass: 'bg-orange-500/25 text-orange-200 border border-orange-400/45' },
  { id: 'temperature', label: 'Suhu Maksimum', activeClass: 'bg-amber-500/25 text-amber-200 border border-amber-400/45' },
  { id: 'rainfall', label: 'Curah Hujan', activeClass: 'bg-sky-500/25 text-sky-200 border border-sky-400/45' },
  { id: 'prediction', label: 'Prediksi AI 2025', activeClass: 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/45' },
]

export default function Geospatial({ embedded = false, hideFilterBar = false }) {
  const {
    year,
    month,
    province,
    districtId,
    selectedDistrictMeta,
    selectDistrict,
  } = useAnalyticalContext()

  const [layerMode, setLayerMode] = useState('hotspot')
  const [highlightDrySoil, setHighlightDrySoil] = useState(false)
  const [highlightLowRain, setHighlightLowRain] = useState(false)
  const [showFireMarkers, setShowFireMarkers] = useState(true)
  const [slideIdx, setSlideIdx] = useState(0)

  const activeClimateMonth = month ?? 9
  const boundaries = useBoundaries()

  const districtRequest = useApi(
    '/api/geospatial/hotspots',
    { year, month: month ?? undefined },
    { keepPreviousData: false },
  )
  const climateDistricts = useApi(
    '/api/climate/districts',
    { year, month: activeClimateMonth },
    { keepPreviousData: false },
  )
  const pred2025 = useApi(
    '/api/early-warning/predictions',
    { month: activeClimateMonth },
    { keepPreviousData: false },
  )
  const insightsReq = useApi('/api/overview/insights', {
    year,
    month: month ?? undefined,
    province: province || undefined,
  })

  const allHotspots = useMemo(
    () => districtRequest.data || [],
    [districtRequest.data],
  )

  const climateLookup = useMemo(() => {
    const map = new Map()
    for (const row of climateDistricts.data || []) {
      map.set(String(row.district_id), row)
    }
    return map
  }, [climateDistricts.data])

  const predLookup = useMemo(() => {
    const map = new Map()
    for (const row of pred2025.data || []) {
      map.set(String(row.district_id), row)
    }
    return map
  }, [pred2025.data])

  const enrichedRecords = useMemo(
    () =>
      allHotspots.map((item) => {
        const fid = String(item.district_id)
        const c = climateLookup.get(fid)
        const pr = predLookup.get(fid)
        return {
          ...item,
          GWETTOP: c?.GWETTOP ?? null,
          GWETROOT: c?.GWETROOT ?? null,
          T2M_MAX: c?.T2M_MAX ?? null,
          T2M: c?.T2M ?? null,
          RH2M: c?.RH2M ?? null,
          WS10M: c?.WS10M ?? null,
          rainfall_monthly_mm: c?.rainfall_monthly_mm ?? null,
          predicted_label: pr?.predicted_label ?? null,
          probability_high: pr?.probability_high ?? null,
        }
      }),
    [allHotspots, climateLookup, predLookup],
  )

  const scopedHotspots = useMemo(() => {
    if (!province) return enrichedRecords
    const target = province.toLowerCase()
    return enrichedRecords.filter(
      (item) => (item.province_name || '').toLowerCase() === target,
    )
  }, [enrichedRecords, province])

  const availableDistricts = useMemo(
    () => scopedHotspots.filter((item) => item.hotspot_count != null),
    [scopedHotspots],
  )

  const totalHotspots = useMemo(
    () =>
      availableDistricts.length
        ? availableDistricts.reduce(
            (total, item) => total + Number(item.hotspot_count),
            0,
          )
        : null,
    [availableDistricts],
  )

  const activeDistricts = useMemo(
    () =>
      availableDistricts.length
        ? availableDistricts.filter((item) => item.hotspot_count > 0).length
        : null,
    [availableDistricts],
  )

  const highConfidence = useMemo(
    () =>
      availableDistricts.length
        ? availableDistricts.reduce(
            (total, item) => total + Number(item.high_confidence_count || 0),
            0,
          )
        : null,
    [availableDistricts],
  )

  const dryDistrictCount = useMemo(
    () =>
      scopedHotspots.filter((d) => d.GWETTOP != null && d.GWETTOP < 0.55).length,
    [scopedHotspots],
  )

  const topDistricts = useMemo(
    () =>
      [...availableDistricts]
        .sort((a, b) => b.hotspot_count - a.hotspot_count)
        .slice(0, 10),
    [availableDistricts],
  )

  const selectedDistrictRecord = useMemo(() => {
    if (!districtId) return null
    return (
      enrichedRecords.find(
        (item) => String(item.district_id) === String(districtId),
      ) || null
    )
  }, [enrichedRecords, districtId])

  const mapProperties = useCallback((baseProps, record) => {
    if (record) {
      return { ...baseProps, ...record, data_matched: true }
    }
    return {
      ...baseProps,
      hotspot_count: null,
      high_confidence_count: null,
      data_matched: false,
    }
  }, [])

  const mergedGeoJson = useMergedGeoJson(
    boundaries.data,
    enrichedRecords,
    mapProperties,
  )

  const period = month ? `${formatMonth(month)} ${year}` : `Tahun ${year}`
  const ins = useMemo(() => insightsReq.data || {}, [insightsReq.data])

  const insightSlides = useMemo(() => {
    const topD = topDistricts[0]
    const drv0 = ins.drivers?.[0]
    return [
      {
        badge: 'Episentrum Spasial',
        title: topD
          ? `${topD.district_name} (${formatNumber(topD.hotspot_count)} titik)`
          : 'Pantauan Titik Panas Aktif',
        body: topD
          ? `Konsentrasi tertinggi pada ${period} berada di ${topD.district_name} (${topD.province_name || 'wilayah aktif'}).`
          : 'Pilih periode bulan atau tahun untuk memantau sebaran titik panas aktif.',
      },
      {
        badge: 'Korelasi Lahan',
        title: drv0 ? `${drv0.label} (ρ = ${formatDecimal(drv0.correlation, 2)})` : 'Kekeringan & Api',
        body: drv0
          ? `${drv0.label} mencatat keterkaitan terkuat terhadap kemunculan titik panas pada cakupan ini.`
          : 'Aktifkan lapisan Kekeringan Tanah atau Curah Hujan untuk membandingkan kondisi fisik lahan.',
      },
      {
        badge: 'Rekor Historis',
        title: ins.worst_year
          ? `Lonjakan Puncak ${ins.worst_year.year}`
          : 'Tren 2018–2025',
        body: ins.worst_year
          ? `Tahun ${ins.worst_year.year} mencatat ${formatNumber(ins.worst_year.hotspot_count)} titik panas saat indeks kebasahan tanah turun di bawah 0,55.`
          : 'Perbandingan antartahun memperlihatkan kontras fase kering El Niño dan tahun basah.',
      },
      {
        badge: 'Catatan Metodologi',
        title: 'Anomali Termal vs Verifikasi',
        body: 'Deteksi satelit VIIRS menandakan anomali suhu permukaan yang menjadi rujukan verifikasi tim lapangan.',
      },
    ]
  }, [topDistricts, ins, period])

  const activeSlide = insightSlides[slideIdx % insightSlides.length]

  const mapToolbar = (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wider text-zinc-400">
          <Layers size={12} className="text-orange-400" /> Lapisan:
        </span>
        {LAYER_OPTIONS.map((opt) => {
          const active = layerMode === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLayerMode(opt.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                active
                  ? opt.activeClass
                  : 'border border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/12 px-2.5 py-0.5 text-[11px] text-orange-200">
          <input
            type="checkbox"
            checked={showFireMarkers}
            onChange={(e) => setShowFireMarkers(e.target.checked)}
            className="accent-orange-500"
          />
          Titik Api
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/12 px-2.5 py-0.5 text-[11px] text-red-200">
          <input
            type="checkbox"
            checked={highlightDrySoil}
            onChange={(e) => setHighlightDrySoil(e.target.checked)}
            className="accent-red-500"
          />
          Tanah &lt;0,55
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-[11px] text-amber-200">
          <input
            type="checkbox"
            checked={highlightLowRain}
            onChange={(e) => setHighlightLowRain(e.target.checked)}
            className="accent-amber-500"
          />
          Hujan &lt;60mm
        </label>
      </div>
    </div>
  )

  return (
    <div className="space-y-5">
      {!hideFilterBar &&
        (embedded ? (
          <div className="glass-bento p-3.5">
            <RegionFilterControls showYear showMonth showProvince showDistrict />
          </div>
        ) : (
          <PageHeader
            eyebrow="02 · Peta Sebaran & Faktor Lingkungan"
            title="Peta Interaktif Titik Panas &"
            accentText="Kondisi Lahan"
            description="Eksplorasi 5 lapisan geospasial dari deteksi VIIRS, kebasahan tanah, suhu, curah hujan, hingga risiko AI 2025."
          >
            <RegionFilterControls showYear showMonth showProvince showDistrict />
          </PageHeader>
        ))}

      {districtRequest.loading ? (
        <KpiGridSkeleton count={4} />
      ) : districtRequest.error ? (
        <ErrorState
          message={districtRequest.error}
          onRetry={districtRequest.refetch}
        />
      ) : (
        <RevealSection
          stagger={0.07}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            variant="featured"
            featuredTone="danger"
            title="Total Deteksi Titik Panas"
            value={formatNumber(totalHotspots)}
            description={`${period}${province ? ` · ${province}` : ''}`}
          />
          <StatCard
            title="Kepercayaan Tinggi"
            value={formatNumber(highConfidence)}
            description="Anomali termal berkepercayaan tinggi"
            accent="#F97316"
          />
          <StatCard
            title="Wilayah Terdeteksi"
            value={formatNumber(activeDistricts)}
            description="Kab/kota dengan ≥ 1 titik panas"
            accent="#F59E0B"
          />
          <StatCard
            title="Wilayah Tanah Kering"
            value={formatNumber(dryDistrictCount)}
            description={`GWETTOP < 0,55 (${formatMonth(activeClimateMonth)} ${year})`}
            accent="#38BDF8"
          />
        </RevealSection>
      )}

      <RevealSection stagger={0.08} className="grid items-start gap-5 xl:grid-cols-12">
        <div className="space-y-2.5 xl:col-span-8">
          {boundaries.error ||
          districtRequest.error ||
          climateDistricts.error ||
          pred2025.error ? (
            <ErrorState
              message={
                boundaries.error ||
                districtRequest.error ||
                climateDistricts.error ||
                pred2025.error
              }
              onRetry={() => {
                boundaries.refetch()
                districtRequest.refetch()
                climateDistricts.refetch()
                pred2025.refetch()
              }}
            />
          ) : boundaries.loading ||
            districtRequest.loading ||
            climateDistricts.loading ||
            pred2025.loading ||
            districtRequest.data == null ||
            climateDistricts.data == null ||
            pred2025.data == null ||
            !mergedGeoJson ? (
            <MapSkeleton title="Memuat lapisan peta interaktif 3D..." />
          ) : (
            <HotspotMap
              data={mergedGeoJson}
              year={year}
              month={month}
              provinceFilter={province}
              selectedDistrictId={districtId}
              selectedDistrictMeta={selectedDistrictMeta}
              onSelect={(props) => selectDistrict(props)}
              isRefreshing={districtRequest.isFetching || climateDistricts.isFetching}
              layerMode={layerMode}
              highlightDrySoil={highlightDrySoil}
              highlightLowRain={highlightLowRain}
              showFireMarkers={showFireMarkers}
              toolbar={mapToolbar}
            />
          )}

          {topDistricts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="mr-1 font-medium text-zinc-500">
                Lompat Cepat:
              </span>
              {topDistricts.slice(0, 5).map((item) => {
                const active = String(item.district_id) === String(districtId)
                return (
                  <button
                    key={item.district_id}
                    type="button"
                    onClick={() => selectDistrict(active ? null : item)}
                    className={`rounded-full px-3 py-1 font-medium transition-all ${
                      active
                        ? 'border border-orange-400/50 bg-orange-500/25 text-white'
                        : 'border border-white/10 bg-white/[0.04] text-zinc-300 hover:border-orange-500/40 hover:text-white'
                    }`}
                  >
                    {item.district_name} · {formatNumber(item.hotspot_count)}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="space-y-4 xl:col-span-4">
          <div className="glass-bento p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-[10.5px] font-medium text-amber-300">
                {activeSlide.badge}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Slide sebelumnya"
                  onClick={() =>
                    setSlideIdx((prev) =>
                      (prev - 1 + insightSlides.length) % insightSlides.length,
                    )
                  }
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-zinc-200 hover:bg-white/12"
                >
                  <ChevronLeft size={13} />
                </button>
                <span className="tabular-nums px-1 text-[10.5px] font-medium text-zinc-400">
                  {slideIdx + 1}/{insightSlides.length}
                </span>
                <button
                  type="button"
                  aria-label="Slide berikutnya"
                  onClick={() =>
                    setSlideIdx((prev) => (prev + 1) % insightSlides.length)
                  }
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-zinc-200 hover:bg-white/12"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>

            <h3 className="mt-3 text-[15px] font-semibold text-white">
              {activeSlide.title}
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-400">
              {activeSlide.body}
            </p>
          </div>

          <div className="glass-bento-ember p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-[0.07em] text-orange-400">
                  Inspektor Wilayah 3D
                </p>
                <h3 className="mt-0.5 text-[16px] font-semibold text-white">
                  {selectedDistrictRecord
                    ? selectedDistrictRecord.district_name
                    : 'Pilih Petak pada Peta'}
                </h3>
              </div>
              {districtId && (
                <button
                  type="button"
                  onClick={() => selectDistrict(null)}
                  className="btn-3d-pill px-2.5 py-1 text-[11px] font-medium"
                >
                  Reset
                </button>
              )}
            </div>

            {selectedDistrictRecord ? (
              <>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {selectedDistrictRecord.province_name || 'Tanpa padanan BPS'} · {period}
                </p>

                <div className="mt-3.5 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3.5">
                  {[
                    ['Titik Panas VIIRS', formatNumber(selectedDistrictRecord.hotspot_count), true, 'text-red-400'],
                    ['Kepercayaan Tinggi', formatNumber(selectedDistrictRecord.high_confidence_count), true, 'text-orange-300'],
                    ['Kebasahan Tanah', `${formatDecimal(selectedDistrictRecord.GWETTOP, 2)} (${(selectedDistrictRecord.GWETTOP ?? 1) < 0.55 ? 'Kering' : 'Lembap'})`, false, 'text-zinc-100'],
                    ['Suhu / Hujan', `${formatDecimal(selectedDistrictRecord.T2M_MAX, 1)}°C · ${formatDecimal(selectedDistrictRecord.rainfall_monthly_mm, 0)}mm`, false, 'text-sky-300'],
                  ].map(([label, value, animateNum, toneClass]) => (
                    <div key={label} className="well-3d p-2.5">
                      <p className="text-[10.5px] font-normal text-zinc-400">{label}</p>
                      <p className={`mt-0.5 text-[13.5px] font-semibold ${toneClass}`}>
                        {animateNum ? <CountUpText value={value} /> : value}
                      </p>
                    </div>
                  ))}
                </div>

                <ContextualJourneyLinks
                  compact
                  keys={['climate', 'early-warning', 'mitigation']}
                  title="Analisis Lanjutan"
                />
              </>
            ) : (
              <p className="mt-2 text-[12.5px] leading-relaxed text-zinc-400">
                Klik petak wilayah pada peta untuk mengangkat poligon 3D dan meninjau indikator lahan serta cuaca.
              </p>
            )}
          </div>
        </div>
      </RevealSection>

      {districtRequest.loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <RevealSection className="glass-bento p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16px] font-semibold tracking-[-0.005em] text-white">
              10 Kabupaten/Kota{' '}
              <span className="title-accent-ember mx-1">
                Titik Panas Tertinggi
              </span>{' '}
              ({period})
            </h3>
            <span className="text-xs text-zinc-500">
              Klik baris untuk fokus 3D di peta
            </span>
          </div>

          <div className="mt-3.5 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium text-zinc-400">
                  <th className="px-3 py-2.5">No</th>
                  <th className="px-3 py-2.5">Kabupaten / Kota</th>
                  <th className="px-3 py-2.5">Provinsi</th>
                  <th className="px-3 py-2.5 text-right">Titik Panas</th>
                  <th className="px-3 py-2.5 text-right">Kepercayaan Tinggi</th>
                  <th className="px-3 py-2.5 text-right">Kebasahan Tanah</th>
                  <th className="px-3 py-2.5 text-right">Curah Hujan</th>
                </tr>
              </thead>

              <tbody>
                {topDistricts.map((item, index) => {
                  const isSelected = String(item.district_id) === String(districtId)
                  return (
                    <tr
                      key={item.district_id}
                      onClick={() => selectDistrict(item)}
                      className={`cursor-pointer border-b border-white/6 transition-colors ${
                        isSelected ? 'bg-orange-500/15' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <td className="tabular-nums px-3 py-2.5 text-zinc-500">
                        {index + 1}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-zinc-100">
                        {item.district_name}
                      </td>
                      <td className="px-3 py-2.5 text-zinc-400">
                        {item.province_name || 'Tidak Tersedia'}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-orange-400">
                        {formatNumber(item.hotspot_count)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right text-zinc-200">
                        {formatNumber(item.high_confidence_count)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-medium text-amber-300">
                        {item.GWETTOP == null ? '—' : formatDecimal(item.GWETTOP, 2)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-medium text-sky-300">
                        {item.rainfall_monthly_mm == null
                          ? '—'
                          : `${formatDecimal(item.rainfall_monthly_mm, 0)} mm`}
                      </td>
                    </tr>
                  )
                })}

                {topDistricts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-zinc-500">
                      Tidak ada wilayah dengan deteksi hotspot pada periode dan filter yang dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </RevealSection>
      )}
    </div>
  )
}
