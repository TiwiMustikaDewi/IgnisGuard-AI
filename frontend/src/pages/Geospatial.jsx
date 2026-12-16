import { useCallback, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import CountUpText from '../components/ui/CountUpText'
import HighlighterWipe from '../components/ui/HighlighterWipe'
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
  { id: 'hotspot', label: 'Titik Panas VIIRS', activeClass: 'bg-[#DC2626] text-white' },
  { id: 'drought_soil', label: 'Kekeringan Tanah', activeClass: 'bg-[#EA580C] text-white' },
  { id: 'temperature', label: 'Suhu Maksimum', activeClass: 'bg-[#D97706] text-white' },
  { id: 'rainfall', label: 'Curah Hujan', activeClass: 'bg-[#0284C7] text-white' },
  { id: 'prediction', label: 'Prediksi AI 2025', activeClass: 'bg-[#4F46E5] text-white' },
]

export default function Geospatial({ embedded = false }) {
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

  const districtRequest = useApi('/api/geospatial/hotspots', {
    year,
    month: month ?? undefined,
  })
  const climateDistricts = useApi('/api/climate/districts', {
    year,
    month: activeClimateMonth,
  })
  const pred2025 = useApi('/api/early-warning/predictions', {
    month: activeClimateMonth,
  })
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
        badge: 'Pusat Titik Panas',
        title: topD
          ? `${topD.district_name} paling tinggi (${formatNumber(topD.hotspot_count)})`
          : 'Pantauan Titik Panas Aktif',
        body: topD
          ? `Pada ${period}, ${topD.district_name} (${topD.province_name || 'wilayah aktif'}) mencatat jumlah deteksi titik panas satelit tertinggi dibanding wilayah lain di cakupan ini.`
          : 'Pilih tahun atau bulan lain untuk memantau distribusi wilayah dengan titik panas aktif.',
      },
      {
        badge: 'Faktor Kekeringan Lahan',
        title: drv0 ? `${drv0.label} Paling Berkaitan` : 'Kondisi Kering & Api',
        body: drv0
          ? `Secara statistik pada cakupan ini, ${drv0.label} memiliki keterkaitan paling menonjol terhadap kemunculan titik panas (nilai korelasi ${formatDecimal(drv0.correlation, 2)}). Gunakan tombol Lapisan Peta untuk melihat poligon wilayahnya.`
          : 'Gunakan pilihan lapisan Kekeringan Tanah dan Curah Hujan pada peta untuk melihat keselarasan kondisi kering dan titik panas.',
      },
      {
        badge: 'Rekor Tahun Terburuk',
        title: ins.worst_year
          ? `Puncak Nasional Tahun ${ins.worst_year.year}`
          : 'Tren Delapan Tahun',
        body: ins.worst_year
          ? `Dalam periode 2018–2025, lonjakan terparah terjadi pada ${ins.worst_year.year} (${formatNumber(ins.worst_year.hotspot_count)} titik panas). Wilayah dengan kebasahan tanah di bawah 0,55 menandakan permukaan lahan sangat kering.`
          : 'Perbandingan tahun membantu masyarakat memahami perubahan antara tahun kering El Niño dan tahun basah.',
      },
      {
        badge: 'Panduan Baca Data',
        title: 'Titik Panas Satelit vs Kebakaran Nyata',
        body: 'Titik panas VIIRS merupakan deteksi anomali suhu panas dari satelit (bukan kepastian kebakaran di lapangan), sehingga tetap membutuhkan verifikasi tim daerah.',
      },
    ]
  }, [topDistricts, ins, period])

  const activeSlide = insightSlides[slideIdx % insightSlides.length]

  const mapToolbar = (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
          <Layers size={13} className="text-[#EA580C]" /> Lapisan Peta:
        </span>
        {LAYER_OPTIONS.map((opt) => {
          const active = layerMode === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLayerMode(opt.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                active
                  ? `${opt.activeClass} shadow-xs`
                  : 'border border-slate-200 bg-white text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0F172A]">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-1 text-[11px] text-[#C2410C]">
          <input
            type="checkbox"
            checked={showFireMarkers}
            onChange={(e) => setShowFireMarkers(e.target.checked)}
            className="accent-[#EA580C]"
          />
          Animasi Titik Api
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2]/70 px-2.5 py-1 text-[11px] text-[#B91C1C]">
          <input
            type="checkbox"
            checked={highlightDrySoil}
            onChange={(e) => setHighlightDrySoil(e.target.checked)}
            className="accent-[#DC2626]"
          />
          Tanah Kering (&lt;0,55)
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB]/80 px-2.5 py-1 text-[11px] text-[#B45309]">
          <input
            type="checkbox"
            checked={highlightLowRain}
            onChange={(e) => setHighlightLowRain(e.target.checked)}
            className="accent-[#D97706]"
          />
          Hujan Minim (&lt;60 mm)
        </label>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="card-3d-ceramic p-4">
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </div>
      ) : (
        <PageHeader
          eyebrow="02 · Peta Sebaran & Faktor Lingkungan"
          title="Peta Interaktif Titik Panas &"
          highlightText="Kondisi Lahan"
          description="Ganti lapisan peta untuk melihat kepadatan titik panas satelit, faktor kekeringan tanah permukaan, suhu maksimum, curah hujan minim, hingga prediksi risiko AI 2025."
        >
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </PageHeader>
      )}

      {year === 2018 && (
        <div className="rounded-2xl border border-[#F59E0B]/50 bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E] sm:text-sm">
          <strong className="font-bold text-[#0F172A]">Catatan 2018:</strong>{' '}
          Arsip satelit tahun 2018 dimulai pada April. Observasi Januari–Maret 2018 belum tersedia di sumber satelit.
        </div>
      )}

      {/* KARTU KPI */}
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
            description="Deteksi satelit tingkat kepercayaan tinggi"
            accent="#EA580C"
          />
          <StatCard
            title="Wilayah Terdeteksi Panas"
            value={formatNumber(activeDistricts)}
            description="Kabupaten/kota mencatat minimal 1 titik panas"
            accent="#D97706"
          />
          <StatCard
            title="Wilayah Tanah Kering"
            value={formatNumber(dryDistrictCount)}
            description={`Kab/kota berkebasahan tanah < 0,55 (${formatMonth(activeClimateMonth)} ${year})`}
            accent="#0284C7"
          />
        </RevealSection>
      )}

      {/* LAYOUT PETA KIRI + PANEL INSIGHT & DETAIL KANAN */}
      <RevealSection stagger={0.08} className="grid items-start gap-6 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          {boundaries.error || districtRequest.error ? (
            <ErrorState
              message={boundaries.error || districtRequest.error}
              onRetry={() => {
                boundaries.refetch()
                districtRequest.refetch()
              }}
            />
          ) : boundaries.loading || !mergedGeoJson ? (
            <MapSkeleton title="Memuat peta interaktif dan lapisan iklim Indonesia..." />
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
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
              <span className="mr-1 font-semibold text-[#475569]">
                Fokus Cepat ({period}):
              </span>
              {topDistricts.slice(0, 5).map((item) => {
                const active = String(item.district_id) === String(districtId)
                return (
                  <button
                    key={item.district_id}
                    type="button"
                    onClick={() => selectDistrict(active ? null : item)}
                    className={`rounded-full px-3 py-1 font-semibold transition-all ${
                      active
                        ? 'bg-[#DC2626] text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-[#0F172A] hover:border-[#EA580C]/50'
                    }`}
                  >
                    {item.district_name} · {formatNumber(item.hotspot_count)}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="space-y-5 xl:col-span-4">
          {/* PANDUAN RINGKAS CARA BACA PETA */}
          <div className="card-3d-ceramic border-l-4 border-l-[#D97706] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309] ring-1 ring-[#FDE68A]">
                {activeSlide.badge}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Slide sebelumnya"
                  onClick={() =>
                    setSlideIdx((prev) =>
                      (prev - 1 + insightSlides.length) % insightSlides.length,
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="tabular-nums text-[11px] font-semibold text-[#475569]">
                  {slideIdx + 1}/{insightSlides.length}
                </span>
                <button
                  type="button"
                  aria-label="Slide berikutnya"
                  onClick={() =>
                    setSlideIdx((prev) => (prev + 1) % insightSlides.length)
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <h3 className="mt-3 text-base font-bold text-[#0F172A]">
              {activeSlide.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              {activeSlide.body}
            </p>
          </div>

          {/* DETAIL WILAYAH TERPILIH (BERSIH PUTIH) */}
          <div className="card-3d-ceramic border-t-4 border-t-[#EA580C] p-5 text-[#0F172A]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                  Detail Wilayah Terpilih
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-[#0F172A]">
                  {selectedDistrictRecord
                    ? selectedDistrictRecord.district_name
                    : 'Klik Peta atau Tabel'}
                </h2>
              </div>
              {districtId && (
                <button
                  type="button"
                  onClick={() => selectDistrict(null)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
                >
                  Hapus Pilihan
                </button>
              )}
            </div>

            {selectedDistrictRecord ? (
              <>
                <p className="mt-1 text-xs text-[#475569]">
                  {selectedDistrictRecord.province_name || 'Tanpa padanan BPS'} · {period}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5">
                  {[
                    ['Titik Panas VIIRS', formatNumber(selectedDistrictRecord.hotspot_count), true, 'text-[#DC2626]'],
                    ['Kepercayaan Tinggi', formatNumber(selectedDistrictRecord.high_confidence_count), true, 'text-[#EA580C]'],
                    ['Kebasahan Tanah', `${formatDecimal(selectedDistrictRecord.GWETTOP, 2)} (${(selectedDistrictRecord.GWETTOP ?? 1) < 0.55 ? 'Kering' : 'Lembap'})`, false, 'text-[#0F172A]'],
                    ['Suhu / Hujan', `${formatDecimal(selectedDistrictRecord.T2M_MAX, 1)} °C · ${formatDecimal(selectedDistrictRecord.rainfall_monthly_mm, 0)} mm`, false, 'text-[#0284C7]'],
                  ].map(([label, value, animateNum, toneClass]) => (
                    <div key={label} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5">
                      <p className="text-[11px] font-medium text-[#475569]">{label}</p>
                      <p className={`mt-1 text-sm font-extrabold sm:text-base ${toneClass}`}>
                        {animateNum ? <CountUpText value={value} /> : value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <ContextualJourneyLinks
                    compact
                    keys={['climate', 'early-warning', 'vulnerability', 'mitigation']}
                    title="Lanjutkan Analisis Wilayah Ini"
                  />
                </div>
              </>
            ) : (
              <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
                Klik wilayah mana pun pada peta atau klik titik api berkedip untuk membaca jumlah titik panas, kekeringan lahan, suhu, curah hujan, serta status risiko 2025.
              </p>
            )}
          </div>
        </div>
      </RevealSection>

      {/* TABEL PERINGKAT 10 WILAYAH */}
      {districtRequest.loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <RevealSection className="card-3d-ceramic p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
              10 Kabupaten/Kota dengan <HighlighterWipe tone="red">Titik Panas Tertinggi</HighlighterWipe>
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              Periode {period}{province ? ` · ${province}` : ''} · Klik baris untuk menerbangkan peta ke lokasi tersebut
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#475569]">
                  <th className="px-3 py-3">No</th>
                  <th className="px-3 py-3">Kabupaten / Kota</th>
                  <th className="px-3 py-3">Provinsi</th>
                  <th className="px-3 py-3 text-right">Titik Panas</th>
                  <th className="px-3 py-3 text-right">Kepercayaan Tinggi</th>
                  <th className="px-3 py-3 text-right">Kebasahan Tanah</th>
                  <th className="px-3 py-3 text-right">Curah Hujan</th>
                </tr>
              </thead>

              <tbody>
                {topDistricts.map((item, index) => {
                  const isSelected = String(item.district_id) === String(districtId)
                  return (
                    <tr
                      key={item.district_id}
                      onClick={() => selectDistrict(item)}
                      className={`cursor-pointer border-b border-slate-100 transition-colors ${
                        isSelected ? 'bg-[#FFF7ED]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="tabular-nums px-3 py-3 text-[#475569]">
                        {index + 1}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#0F172A]">
                        {item.district_name}
                      </td>
                      <td className="px-3 py-3 text-[#475569]">
                        {item.province_name || 'Tidak Tersedia'}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-right font-bold text-[#DC2626]">
                        {formatNumber(item.hotspot_count)}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-right text-[#0F172A]">
                        {formatNumber(item.high_confidence_count)}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-right font-medium text-[#EA580C]">
                        {item.GWETTOP == null ? 'Tdk Tersedia' : formatDecimal(item.GWETTOP, 2)}
                      </td>
                      <td className="tabular-nums px-3 py-3 text-right font-medium text-[#0284C7]">
                        {item.rainfall_monthly_mm == null
                          ? 'Tdk Tersedia'
                          : `${formatDecimal(item.rainfall_monthly_mm, 0)} mm`}
                      </td>
                    </tr>
                  )
                })}

                {topDistricts.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#475569]">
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
