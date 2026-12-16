import { useMemo } from 'react'
import {
  ArrowRight,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  MapPin,
  RotateCcw,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react'
import useApi from '../hooks/useApi'
import { useBoundaries, useMergedGeoJson } from '../hooks/useBoundaries'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import CountUpText from '../components/ui/CountUpText'
import HighlighterWipe from '../components/ui/HighlighterWipe'
import RevealSection from '../components/ui/RevealSection'
import RegionFilterControls from '../components/ui/RegionFilterControls'
import ErrorState from '../components/ui/ErrorState'
import { MapSkeleton, PanelSkeleton } from '../components/ui/Skeleton'
import HotspotMap from '../components/maps/HotspotMap'
import YearlyHotspotChart from '../components/charts/YearlyHotspotChart'
import {
  provinceToIsland,
  formatCompact,
  formatDecimal,
  formatMonth,
  formatNumber,
  formatPercent,
  formatShortMonth,
} from '../utils/formatters'

const YEARS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]

const ISLAND_COLORS = [
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#0284C7',
  '#4F46E5',
  '#16A34A',
  '#64748B',
]

const DRIVER_ICONS = {
  GWETTOP: Droplets,
  GWETROOT: Droplets,
  PRECTOTCORR: CloudRain,
  T2M_MAX: Thermometer,
  RH2M: CloudRain,
  WS10M: Wind,
}

export default function Overview() {
  const {
    year,
    month,
    districtId,
    province,
    selectedDistrictMeta,
    setYear,
    setMonth,
    selectDistrict,
    navigateWithContext,
  } = useAnalyticalContext()

  const boundaries = useBoundaries()

  const summary = useApi('/api/overview/summary', {
    year,
    province: province || undefined,
    district_id: districtId || undefined,
  })

  // Perbandingan 7 pulau tetap menyeluruh meski pengguna menyorot 1 kabupaten/kota
  const nationalInsights = useApi('/api/overview/insights', {
    year,
    month: month ?? undefined,
  })

  const scopedInsights = useApi('/api/overview/insights', {
    year,
    month: month ?? undefined,
    province: province || undefined,
    district_id: districtId || undefined,
  })

  const yearly = useApi('/api/overview/yearly-trend', {
    province: province || undefined,
    district_id: districtId || undefined,
  })

  const monthly = useApi('/api/overview/monthly-trend', {
    year,
    province: province || undefined,
    district_id: districtId || undefined,
  })

  const topDistricts = useApi('/api/overview/top-districts', {
    year,
    limit: 10,
    province: province || undefined,
  })

  const mapHotspots = useApi('/api/geospatial/hotspots', {
    year,
    month: month ?? undefined,
  })

  const vulnSummary = useApi(
    '/api/vulnerability/summary',
    {
      province: province || undefined,
      district_id: districtId || undefined,
    },
    { ttlMs: 30 * 60 * 1000 },
  )

  const mergedGeoJson = useMergedGeoJson(boundaries.data, mapHotspots.data || [])

  const s = summary.data || {}
  const insScoped = scopedInsights.data || {}
  const insNat = nationalInsights.data || {}

  const scopeLabel = selectedDistrictMeta
    ? `${selectedDistrictMeta.district_name}${selectedDistrictMeta.province_name ? `, ${selectedDistrictMeta.province_name}` : ''}`
    : province
      ? `Provinsi ${province}`
      : 'Seluruh Indonesia'

  const periodLabel = month ? `${formatMonth(month)} ${year}` : `Sepanjang ${year}`

  const activeIslandHighlight = selectedDistrictMeta?.province_name
    ? provinceToIsland(selectedDistrictMeta.province_name)
    : province
      ? provinceToIsland(province)
      : null

  const selectedMonthRow = (monthly.data || []).find(
    (item) => Number(item.month) === Number(month),
  )

  const affectedRatio =
    s.district_features > 0
      ? Math.round((s.districts_with_detections / s.district_features) * 100)
      : 0

  const displayHotspots = selectedMonthRow
    ? selectedMonthRow.archive_available
      ? selectedMonthRow.hotspot_count
      : null
    : s.total_hotspots

  const recallPer100 = Math.round((s.model_high_recall || 0.8031) * 100)

  const yoyLabel =
    insScoped.yoy_change_pct == null
      ? `${s.available_months || 0}/12 bulan arsip tersedia`
      : `${insScoped.yoy_change_pct > 0 ? 'Naik' : 'Turun'} ${String(Math.abs(insScoped.yoy_change_pct)).replace('.', ',')}% dibanding ${year - 1}`

  const islandList = useMemo(
    () => (insNat.islands || []).filter((item) => item.island !== 'Non-Administratif'),
    [insNat.islands],
  )

  const monthlyMax = useMemo(
    () => Math.max(1, ...(monthly.data || []).map((m) => m.hotspot_count || 0)),
    [monthly.data],
  )

  const topList = useMemo(
    () => topDistricts.data || [],
    [topDistricts.data],
  )
  const topDistrictMax = useMemo(
    () => Math.max(1, ...topList.map((d) => d.hotspot_count || 0)),
    [topList],
  )

  const focusedRecord = useMemo(() => {
    if (!districtId || !mapHotspots.data?.length) return null
    return (
      mapHotspots.data.find(
        (d) => String(d.district_id) === String(districtId),
      ) || null
    )
  }, [districtId, mapHotspots.data])

  return (
    <div className="space-y-12 pb-6">
      {/* ===================================================================
          PITA 1 — ATLAS EDITORIAL NUSANTARA (TANPA KOTAK KARTU BERULANG)
         =================================================================== */}
      <section className="space-y-6">
        {/* Garis Masthead Kronologi Cepat */}
        <div className="flex flex-col gap-3 border-b border-slate-300/80 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#475569]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#DC2626]" />
            <span>Laporan Terbuka Situasi Karhutla Indonesia · 2018–2025</span>
          </div>

          {/* Pemilih Tahun Linimasa */}
          <div className="flex flex-wrap items-center gap-1">
            {YEARS.map((y) => {
              const active = Number(year) === y
              const isWorst = y === 2019
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYear(y)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-all sm:px-3 ${
                    active
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : isWorst
                        ? 'bg-[#FEF2F2] text-[#B91C1C] ring-1 ring-[#FECACA] hover:bg-[#FEE2E2]'
                        : 'text-[#475569] hover:bg-white hover:text-[#0F172A] hover:ring-1 hover:ring-slate-200'
                  }`}
                  title={isWorst ? 'Tahun dengan titik panas terpadat (2019)' : `Lihat data tahun ${y}`}
                >
                  {y}
                  {isWorst && !active && (
                    <span className="text-[10px] font-extrabold text-[#DC2626]">*</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Bilah Filter Terbuka */}
        <div className="border-b border-slate-200/80 pb-4">
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </div>

        {year === 2018 && (
          <div className="border-l-4 border-[#D97706] bg-[#FFFBEB]/80 px-4 py-2.5 text-xs leading-relaxed text-[#92400E] sm:text-sm">
            <strong className="font-bold text-[#0F172A]">Catatan Arsip 2018:</strong>{' '}
            Perekaman satelit NASA VIIRS dimulai pada April 2018. Januari–Maret 2018 tidak memiliki rekaman arsip (bukan bernilai nol titik panas).
          </div>
        )}

        {/* Tata Letak Asimetris: Narasi & Angka Raksasa Kiri (5 Kolom) + Peta Api Nusantara Kanan (7 Kolom) */}
        <div className="grid items-start gap-8 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-5">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-4xl lg:text-[40px] lg:leading-[1.15]">
                Rekaman Titik Panas{' '}
                <HighlighterWipe tone="amber">{periodLabel}</HighlighterWipe>
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#475569] sm:text-base">
                Pantauan kondisi daratan di <strong className="text-[#0F172A]">{scopeLabel}</strong>:
                menghubungkan titik panas satelit, kekeringan cuaca, hingga warga yang paling perlu bersiaga.
              </p>
            </div>

            {summary.error ? (
              <ErrorState message={summary.error} onRetry={summary.refetch} />
            ) : (
              <>
                {/* Angka Utama Terbuka Tanpa Bingkai Kartu */}
                <div className="pt-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="tabular-nums text-5xl font-black tracking-tight text-[#DC2626] sm:text-6xl">
                      {summary.loading && !summary.data ? (
                        '...'
                      ) : displayHotspots == null ? (
                        'Tdk Tersedia'
                      ) : (
                        <CountUpText value={formatNumber(displayHotspots)} />
                      )}
                    </span>
                    <span className="text-sm font-bold text-[#0F172A]">
                      titik panas terdeteksi satelit
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-[#475569] sm:text-sm">
                    <strong className="text-[#EA580C]">
                      <CountUpText value={formatNumber(s.high_confidence_hotspots)} />
                    </strong>{' '}
                    deteksi kepercayaan tinggi · {yoyLabel}
                  </p>
                </div>

                {/* 3 Angka Kunci Pemisah Garis Tipis (Tanpa 4 Kartu Grid) */}
                <div className="grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 py-3 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:py-4">
                  <div className="py-2 sm:py-0 sm:pr-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
                      <MapPin size={13} /> Wilayah Terdampak
                    </div>
                    <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#0F172A]">
                      <CountUpText value={`${affectedRatio}%`} />
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      {formatNumber(s.districts_with_detections)} dari {formatNumber(s.district_features)} daerah
                    </p>
                  </div>

                  <div className="py-2 sm:px-4 sm:py-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                      <Thermometer size={13} /> Cuaca Rata-Rata
                    </div>
                    <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#0F172A]">
                      {formatDecimal(s.mean_temperature, 1)} °C
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      Hujan {formatDecimal(s.mean_monthly_rainfall, 0)} mm/bln
                    </p>
                  </div>

                  <div className="py-2 sm:py-0 sm:pl-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                      <Users size={13} /> Warga Usia Rentan
                    </div>
                    <p className="tabular-nums mt-1 text-2xl font-extrabold text-[#0F172A]">
                      <CountUpText value={formatCompact(vulnSummary.data?.vulnerable_population)} />
                    </p>
                    <p className="text-[11px] text-[#475569]">
                      Anak &amp; lansia · BPS 2025
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Sorotan Singkat Fakta Lapangan */}
            <div className="space-y-2.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
              {insScoped.worst_year && (
                <p>
                  <strong className="text-[#DC2626]">Rekam Terberat (2018–2025):</strong>{' '}
                  Tahun <strong>{insScoped.worst_year.year}</strong> mencatat lonjakan{' '}
                  <strong className="text-[#0F172A]">
                    <CountUpText value={formatNumber(insScoped.worst_year.hotspot_count)} />
                  </strong>{' '}
                  titik panas
                  {insScoped.worst_vs_quietest_ratio != null && insScoped.quietest_year
                    ? ` — ${String(insScoped.worst_vs_quietest_ratio).replace('.', ',')}× lebih tinggi dari tahun ${insScoped.quietest_year.year}.`
                    : '.'}
                </p>
              )}

              {insScoped.top_district_year && (
                <p>
                  <strong className="text-[#EA580C]">Konsentrasi Tertinggi ({periodLabel}):</strong>{' '}
                  <button
                    type="button"
                    onClick={() => selectDistrict(insScoped.top_district_year)}
                    className="font-bold text-[#0F172A] underline decoration-[#EA580C]/50 underline-offset-2 hover:text-[#EA580C]"
                  >
                    {insScoped.top_district_year.district_name}
                  </button>{' '}
                  ({insScoped.top_district_year.province_name}) dengan{' '}
                  <strong>{formatNumber(insScoped.top_district_year.hotspot_count)}</strong> deteksi (
                  {String(insScoped.top_district_year.share_pct).replace('.', ',')}% cakupan aktif).
                </p>
              )}

              <p>
                <strong className="text-[#0284C7]">Kesiagaan 2 Bulan Lebih Awal:</strong>{' '}
                Pada uji arsip historis 2025, sistem pemetaan menandai{' '}
                <strong className="text-[#0F172A]">{recallPer100} dari 100</strong> lonjakan tinggi 2 bulan sebelumnya (ROC-AUC {formatPercent(s.model_roc_auc_high)} · Akurasi {formatPercent(s.model_accuracy)}).
              </p>
            </div>

            {/* Aksi Navigasi Kontekstual */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigateWithContext('/peta-iklim?tab=sebaran')}
                className="inline-flex items-center gap-2 rounded-full bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#DC2626]"
              >
                <Compass size={14} />
                Eksplorasi Lapisan Peta &amp; Cuaca
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('/mitigasi-risiko?tab=mitigasi')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] underline decoration-slate-300 underline-offset-4 hover:text-[#EA580C] hover:decoration-[#EA580C]"
              >
                Cek Prioritas Perlindungan Wilayah
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Kanan: Peta Api Berkedip Seluruh Nusantara Langsung di Halaman Utama */}
          <div className="space-y-2.5 xl:col-span-7">
            {boundaries.error || mapHotspots.error ? (
              <ErrorState
                message={boundaries.error || mapHotspots.error}
                onRetry={() => {
                  boundaries.refetch()
                  mapHotspots.refetch()
                }}
              />
            ) : boundaries.loading || !mergedGeoJson ? (
              <MapSkeleton title="Menyiapkan peta titik api Nusantara..." />
            ) : (
              <HotspotMap
                compact
                heightClass="h-[340px] sm:h-[420px] xl:h-[480px]"
                data={mergedGeoJson}
                year={year}
                month={month}
                provinceFilter={province}
                selectedDistrictId={districtId}
                selectedDistrictMeta={selectedDistrictMeta}
                onSelect={(props) => selectDistrict(props)}
                isRefreshing={mapHotspots.isFetching}
                showFireMarkers
              />
            )}

            {/* Strip Interaksi Peta Wilayah Terpilih */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#475569]">
              {focusedRecord || selectedDistrictMeta ? (
                <>
                  <span>
                    Sorotan peta:{' '}
                    <strong className="text-[#0F172A]">
                      {(focusedRecord || selectedDistrictMeta).district_name}
                    </strong>{' '}
                    ({(focusedRecord || selectedDistrictMeta).province_name || 'Nasional'})
                    {focusedRecord?.hotspot_count != null && (
                      <>
                        {' '}
                        · <strong className="text-[#DC2626]">{formatNumber(focusedRecord.hotspot_count)} titik panas</strong>
                      </>
                    )}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateWithContext('/peta-iklim?tab=iklim')}
                      className="font-bold text-[#0284C7] hover:underline"
                    >
                      Cek Cuaca Daerah Ini →
                    </button>
                    <button
                      type="button"
                      onClick={() => selectDistrict(null)}
                      className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#0F172A]"
                    >
                      <RotateCcw size={12} /> Reset
                    </button>
                  </div>
                </>
              ) : (
                <span>
                  Tip: Klik poligon provinsi/kabupaten atau simbol api berkedip pada peta untuk memfokuskan angka wilayah tersebut.
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          PITA 2 — KRONOLOGI TAHUNAN & DETAK MUSIM BULANAN (TERBUKA TANPA KOTAK)
         =================================================================== */}
      <RevealSection
        id="tren"
        stagger={0.07}
        className="scroll-mt-28 border-t-2 border-[#0F172A] pt-8"
      >
        <div className="grid items-start gap-8 xl:grid-cols-12">
          {/* Kiri: Penjelasan & Pita Detak 12 Bulan Interaktif */}
          <div className="space-y-5 xl:col-span-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#EA580C]">
                Detak Musim Kemarau
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
                Kapan Api Paling Sering Muncul?
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#475569] sm:text-sm">
                Titik panas jarang tersebar merata sepanjang tahun. Setiap bar di bawah menunjukkan intensitas bulan ke bulan pada tahun <strong className="text-[#0F172A]">{year}</strong> — klik salah satu bulan untuk menyorot kondisinya di peta.
              </p>
            </div>

            {monthly.error ? (
              <ErrorState message={monthly.error} onRetry={monthly.refetch} />
            ) : monthly.loading && !monthly.data ? (
              <PanelSkeleton height={180} />
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0F172A]">
                    Kalender Panas Bulanan ({year})
                  </span>
                  {month && (
                    <button
                      type="button"
                      onClick={() => setMonth(null)}
                      className="font-semibold text-[#EA580C] hover:underline"
                    >
                      Tampilkan Semua Bulan
                    </button>
                  )}
                </div>

                {/* 12 Kolom Visual Mini Tanpa Card Wrapper */}
                <div className="grid grid-cols-6 gap-2 border-y border-slate-200 py-4 sm:grid-cols-12">
                  {(monthly.data || []).map((item) => {
                    const avail = item.archive_available
                    const val = item.hotspot_count ?? 0
                    const ratio = avail ? Math.max(8, Math.round((val / monthlyMax) * 100)) : 20
                    const isSelected = Number(month) === Number(item.month)
                    const barColor = !avail
                      ? '#CBD5E1'
                      : val / monthlyMax >= 0.7
                        ? '#DC2626'
                        : val / monthlyMax >= 0.35
                          ? '#EA580C'
                          : '#38BDF8'
                    return (
                      <button
                        key={item.month}
                        type="button"
                        disabled={!avail}
                        onClick={() =>
                          avail && setMonth(isSelected ? null : Number(item.month))
                        }
                        title={`${formatMonth(item.month)} ${year}: ${avail ? `${formatNumber(val)} titik panas` : 'Arsip tidak tersedia'}`}
                        className={`group flex flex-col items-center rounded-lg px-1 py-1.5 transition-all ${
                          isSelected
                            ? 'bg-[#FFF7ED] ring-2 ring-[#EA580C]'
                            : avail
                              ? 'hover:bg-slate-100/80'
                              : 'cursor-not-allowed opacity-55'
                        }`}
                      >
                        <div className="flex h-20 w-full items-end justify-center px-1">
                          <div
                            className="w-full max-w-[18px] rounded-t-sm transition-all duration-300 group-hover:opacity-90"
                            style={{
                              height: `${ratio}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <span className="mt-1.5 text-[10px] font-bold text-[#0F172A]">
                          {formatShortMonth(item.month)}
                        </span>
                        <span className="tabular-nums text-[9px] text-[#475569]">
                          {!avail
                            ? '—'
                            : val >= 1000
                              ? `${Math.round(val / 1000)}rb`
                              : formatNumber(val)}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Kanan: Grafik Tahunan Terbuka (Bare Mode) */}
          <div className="xl:col-span-7">
            {yearly.error ? (
              <ErrorState message={yearly.error} onRetry={yearly.refetch} />
            ) : yearly.loading && !yearly.data ? (
              <PanelSkeleton height={290} />
            ) : (
              <YearlyHotspotChart
                bare
                data={yearly.data || []}
                selectedYear={year}
                onSelectYear={setYear}
              />
            )}
          </div>
        </div>
      </RevealSection>

      {/* ===================================================================
          PITA 3 — SPEKTRUM 7 PULAU NUSANTARA + 10 DAERAH & 4 SINYAL CUACA
         =================================================================== */}
      <RevealSection
        id="peringkat"
        stagger={0.08}
        className="scroll-mt-28 space-y-10 border-t-2 border-[#0F172A] pt-8"
      >
        {/* Bagian A: Spektrum Proporsional Seluruh 7 Pulau Indonesia */}
        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0284C7]">
                Keseimbangan Wilayah Nusantara · {periodLabel}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
                Porsi Titik Panas di 7 Gugus Pulau Indonesia
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigateWithContext('/prediksi-model?tab=peringatan')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] underline decoration-slate-300 underline-offset-4 hover:text-[#DC2626]"
            >
              Lihat perbandingan Aktual vs Prediksi tiap pulau
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Pita Spektrum Proporsional Penuh */}
          <div className="mt-5 flex h-4 w-full overflow-hidden rounded-full bg-slate-100 p-0.5">
            {islandList.map((isl, idx) => {
              const widthPct = Math.max(0.8, isl.share_pct || 0)
              const highlighted =
                !activeIslandHighlight || isl.island === activeIslandHighlight
              return (
                <div
                  key={isl.island}
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: ISLAND_COLORS[idx % ISLAND_COLORS.length],
                    opacity: highlighted ? 1 : 0.25,
                  }}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-opacity duration-300"
                  title={`${isl.island}: ${formatNumber(isl.hotspot_count)} titik panas (${String(isl.share_pct).replace('.', ',')}%)`}
                />
              )
            })}
          </div>

          {/* 7 Kolom Indeks Pulau Terbuka (Semua 7 Pulau Selalu Muncul) */}
          <div className="mt-4 grid grid-cols-2 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-4 lg:grid-cols-7 lg:divide-x lg:divide-y-0">
            {islandList.map((isl, idx) => {
              const color = ISLAND_COLORS[idx % ISLAND_COLORS.length]
              const isHighlighted = activeIslandHighlight === isl.island
              return (
                <div
                  key={isl.island}
                  className={`px-3 py-3 transition-colors ${
                    isHighlighted ? 'bg-[#FFF7ED]' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="truncate text-xs font-bold text-[#0F172A]">
                      {isl.island}
                    </span>
                  </div>
                  <p className="tabular-nums mt-1.5 text-lg font-black text-[#0F172A]">
                    <CountUpText value={`${String(isl.share_pct).replace('.', ',')}%`} />
                  </p>
                  <p className="tabular-nums text-[11px] text-[#475569]">
                    {formatNumber(isl.hotspot_count)} titik panas
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Bagian B: Papan Peringkat 10 Daerah + 4 Sinyal Lingkungan Lapangan */}
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Kiri: Peringkat Daerah Interaktif Tanpa Recharts Card Box */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  10 Kabupaten/Kota Paling Padat Titik Panas ({year})
                </h3>
                <p className="text-xs text-[#475569]">
                  {province ? `Dalam cakupan Provinsi ${province} · ` : ''}
                  Klik baris daerah untuk menerbangkan peta di atas ke wilayah tersebut
                </p>
              </div>
              {districtId && (
                <button
                  type="button"
                  onClick={() => selectDistrict(null)}
                  className="text-xs font-bold text-[#EA580C] hover:underline"
                >
                  Hapus sorotan
                </button>
              )}
            </div>

            {topDistricts.error ? (
              <ErrorState message={topDistricts.error} onRetry={topDistricts.refetch} />
            ) : topDistricts.loading && !topDistricts.data ? (
              <PanelSkeleton height={340} />
            ) : (
              <div className="divide-y divide-slate-200 border-y border-slate-200">
                {topList.map((item, idx) => {
                  const pct = Math.max(4, Math.round(((item.hotspot_count || 0) / topDistrictMax) * 100))
                  const isSelected = String(item.district_id) === String(districtId)
                  const barTint =
                    isSelected
                      ? 'bg-[#4F46E5]/15'
                      : idx === 0
                        ? 'bg-[#DC2626]/14'
                        : idx < 3
                          ? 'bg-[#EA580C]/12'
                          : 'bg-[#F59E0B]/12'

                  return (
                    <button
                      key={item.district_id}
                      type="button"
                      onClick={() => selectDistrict(item)}
                      className={`relative flex w-full items-center justify-between gap-3 overflow-hidden px-3 py-3 text-left transition-colors ${
                        isSelected ? 'bg-[#EEF2FF]/60 ring-1 ring-inset ring-[#4F46E5]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-500 ${barTint}`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative z-10 flex min-w-0 items-center gap-3">
                        <span
                          className={`tabular-nums w-6 text-xs font-black ${
                            idx === 0 ? 'text-[#DC2626]' : idx < 3 ? 'text-[#EA580C]' : 'text-[#475569]'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {idx < 3 && <Flame size={13} className="shrink-0 text-[#DC2626]" />}
                            <span className="truncate text-sm font-bold text-[#0F172A]">
                              {item.district_name}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#475569]">
                            {item.province_name || 'Tidak Tersedia'}
                          </p>
                        </div>
                      </div>

                      <div className="relative z-10 shrink-0 text-right">
                        <span className="tabular-nums text-sm font-extrabold text-[#0F172A]">
                          <CountUpText value={formatNumber(item.hotspot_count)} />
                        </span>
                        <span className="ml-1 text-[11px] text-[#475569]">titik</span>
                      </div>
                    </button>
                  )
                })}

                {topList.length === 0 && (
                  <p className="p-6 text-center text-xs text-[#475569]">
                    Tidak ada daerah dengan deteksi hotspot pada periode dan provinsi terpilih.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Kanan: 4 Faktor Alam Pemantik Kebakaran di Lapangan */}
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  Mengapa Lahan Mudah Terbakar?
                </h3>
                <p className="text-xs text-[#475569]">
                  Kondisi cuaca di {scopeLabel} berdasarkan pengukuran NASA POWER
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithContext('/peta-iklim?tab=iklim')}
                className="text-xs font-bold text-[#0284C7] hover:underline"
              >
                Detail Iklim →
              </button>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {(insScoped.drivers || []).slice(0, 4).map((drv) => {
                const absR = drv.abs_correlation || 0
                const strengthText =
                  absR >= 0.4 ? 'Kaitan kuat' : absR >= 0.2 ? 'Kaitan sedang' : 'Kaitan ringan'
                const isHeat = drv.variable === 'T2M_MAX' || drv.variable === 'WS10M' || (drv.correlation ?? 0) > 0
                const Icon = DRIVER_ICONS[drv.variable] || Droplets
                const accent = isHeat ? '#EA580C' : '#0284C7'

                return (
                  <div key={drv.variable} className="py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                        <Icon size={15} style={{ color: accent }} />
                        {drv.label}
                      </span>
                      <span
                        className="tabular-nums text-xs font-extrabold"
                        style={{ color: accent }}
                      >
                        {formatDecimal(drv.mean_value, 1)} {drv.unit} · {strengthText}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.round(absR * 180))}%`,
                          backgroundColor: accent,
                        }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                      {drv.explanation}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </RevealSection>

      {/* ===================================================================
          PITA 4 — BEKAL PENGETAHUAN WARGA & ARAH PENELUSURAN LANJUTAN
         =================================================================== */}
      <RevealSection
        id="alur"
        stagger={0.07}
        className="scroll-mt-28 border-t-2 border-[#0F172A] pt-8"
      >
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <span className="text-3xl font-black text-[#DC2626]/25">01</span>
            <h3 className="mt-1 text-base font-extrabold text-[#0F172A]">
              Apa Itu Titik Panas?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Titik panas (<em>hotspot</em>) adalah suhu permukaan tinggi yang terekam satelit NASA VIIRS. Ini merupakan indikasi awal untuk pengecekan lapangan petugas, bukan bukti otomatis luas terbakar.
            </p>
          </div>

          <div>
            <span className="text-3xl font-black text-[#EA580C]/25">02</span>
            <h3 className="mt-1 text-base font-extrabold text-[#0F172A]">
              Puncak Musim Kemarau
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Sepanjang 2018–2025 tercatat <strong>1.114.114</strong> titik panas terpetakan di 519 wilayah. Lonjakan paling kerap memuncak pada Agustus–Oktober saat curah hujan di bawah 60 mm dan tanah mengering.
            </p>
          </div>

          <div>
            <span className="text-3xl font-black text-[#4F46E5]/25">03</span>
            <h3 className="mt-1 text-base font-extrabold text-[#0F172A]">
              Perlindungan Warga Rentan
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Data kependudukan BPS 2025 (<strong>88,3 juta</strong> anak 0–14 tahun &amp; lansia 65+) disandingkan dengan pemetaan dini 2 bulan sebelumnya sebagai gambaran kerentanan daerah, bukan jumlah korban jiwa.
            </p>
          </div>

          <div className="flex flex-col justify-between">
            <div>
              <span className="text-3xl font-black text-[#0284C7]/25">04</span>
              <h3 className="mt-1 text-base font-extrabold text-[#0F172A]">
                Telusuri Modul Lengkap
              </h3>
            </div>
            <div className="mt-3 flex flex-col divide-y divide-slate-200 border-y border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => navigateWithContext('/peta-iklim?tab=sebaran')}
                className="flex items-center justify-between py-2.5 text-left text-[#0F172A] hover:text-[#DC2626]"
              >
                <span>Peta Lapisan Api &amp; Kekeringan</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('/peta-iklim?tab=iklim')}
                className="flex items-center justify-between py-2.5 text-left text-[#0F172A] hover:text-[#0284C7]"
              >
                <span>Kondisi Iklim &amp; El Niño</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('/prediksi-model?tab=peringatan')}
                className="flex items-center justify-between py-2.5 text-left text-[#0F172A] hover:text-[#EA580C]"
              >
                <span>Peringatan Dini &amp; Pulau 2025</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('/mitigasi-risiko?tab=mitigasi')}
                className="flex items-center justify-between py-2.5 text-left text-[#0F172A] hover:text-[#4F46E5]"
              >
                <span>Prioritas Tindakan Wilayah</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </RevealSection>
    </div>
  )
}
