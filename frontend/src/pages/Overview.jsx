import { useMemo } from 'react'
import {
  ArrowRight,
  CloudRain,
  Droplets,
  Flame,
  RotateCcw,
  Thermometer,
  Wind,
} from 'lucide-react'
import useApi from '../hooks/useApi'
import { useBoundaries, useMergedGeoJson } from '../hooks/useBoundaries'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import CountUpText from '../components/ui/CountUpText'
import StatCard from '../components/ui/StatCard'
import RevealSection from '../components/ui/RevealSection'
import RegionFilterControls from '../components/ui/RegionFilterControls'
import ErrorState from '../components/ui/ErrorState'
import { KpiGridSkeleton, MapSkeleton, PanelSkeleton } from '../components/ui/Skeleton'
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
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#38BDF8',
  '#818CF8',
  '#22C55E',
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

  const mapHotspots = useApi(
    '/api/geospatial/hotspots',
    { year, month: month ?? undefined },
    { keepPreviousData: false },
  )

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

  const highConfRatio =
    s.total_hotspots > 0
      ? Math.round(((s.high_confidence_hotspots || 0) / s.total_hotspots) * 100)
      : 0

  const recallPer100 = Math.round((s.model_high_recall || 0.8031) * 100)

  const yoyLabel =
    insScoped.yoy_change_pct == null
      ? `${s.available_months || 0}/12 bln arsip`
      : `${insScoped.yoy_change_pct > 0 ? '+' : '-'}${String(Math.abs(insScoped.yoy_change_pct)).replace('.', ',')}% YoY`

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
    <div className="space-y-5">
      {/* ===================================================================
          1. EXECUTIVE COMMAND HEADER & INTEGRATED FILTER BAR
         =================================================================== */}
      <div className="glass-bento p-5 sm:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-orange-400">
              <span className="led-live h-1.5 w-1.5 rounded-full bg-orange-400" />
              Intelijen Spasial Karhutla · {scopeLabel}
            </span>

            <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-white sm:text-[28px] lg:text-[31px] lg:leading-[1.18]">
              Rekaman Titik Panas{' '}
              <span className="title-accent-ember ml-0.5">{periodLabel}</span>
            </h1>

            <p className="mt-1.5 max-w-2xl text-[13.5px] font-normal text-zinc-300/80">
              Pemantauan terpadu anomali termal satelit VIIRS, klimatologi NASA POWER, peringatan dini AI XGBoost, dan kerentanan penduduk BPS.
            </p>
          </div>

          {/* Kapsul Linimasa Tahun — di sisi kanan, rata tengah vertikal sejajar judul */}
          <div className="no-scrollbar glass-nav-capsule inline-flex max-w-full shrink-0 flex-nowrap items-center gap-0.5 self-start overflow-x-auto rounded-full p-1 xl:self-center">
            {YEARS.map((y) => {
              const active = Number(year) === y
              const isWorst = y === 2019
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYear(y)}
                  className={`inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs transition-all sm:px-3 ${
                    active
                      ? 'glass-nav-pill-active font-semibold text-white'
                      : isWorst
                        ? 'font-medium text-red-300 hover:bg-red-500/15'
                        : 'font-medium text-zinc-300/80 hover:bg-white/[0.06] hover:text-white'
                  }`}
                  title={isWorst ? 'Puncak El Niño 2019' : `Tahun ${y}`}
                >
                  {y}
                  {isWorst && !active && (
                    <span className="text-[10px] text-red-400">*</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Filter Kontekstual (tombol Atur Ulang berada di sisi kanan) */}
        <div className="mt-4 border-t border-white/8 pt-4">
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </div>
      </div>

      {year === 2018 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <strong className="font-semibold text-white">Catatan Arsip 2018:</strong> Rekaman satelit VIIRS dimulai April 2018 (observasi Jan–Mar belum tersedia).
        </div>
      )}

      {/* ===================================================================
          2. 4-COLUMN EXECUTIVE KPI METRICS ROW
         =================================================================== */}
      {summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : summary.loading && !summary.data ? (
        <KpiGridSkeleton count={4} />
      ) : (
        <RevealSection
          stagger={0.06}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <StatCard
            variant="featured"
            featuredTone="ember"
            title="Total Deteksi Satelit VIIRS"
            value={displayHotspots == null ? 'Tdk Tersedia' : formatNumber(displayHotspots)}
            badge={yoyLabel}
            description={
              insScoped.worst_year
                ? `Rekor puncak historis ${insScoped.worst_year.year}: ${formatNumber(insScoped.worst_year.hotspot_count)} titik`
                : `Cakupan ${scopeLabel}`
            }
          />
          <StatCard
            title="Deteksi Kepercayaan Tinggi"
            value={formatNumber(s.high_confidence_hotspots)}
            badge={`${highConfRatio}% porsi`}
            progress={highConfRatio}
            accent="#F97316"
            description="Anomali termal prioritas verifikasi lapangan"
          />
          <StatCard
            title="Cakupan Wilayah & Iklim"
            value={`${affectedRatio}%`}
            badge={`${formatDecimal(s.mean_temperature, 1)}°C · ${formatDecimal(s.mean_monthly_rainfall, 0)}mm`}
            progress={affectedRatio}
            accent="#38BDF8"
            description={`${formatNumber(s.districts_with_detections)} dari ${formatNumber(s.district_features)} wilayah terdampak`}
          />
          <StatCard
            title="Deteksi Dini AI (-2 Bulan)"
            value={`${recallPer100}%`}
            badge={`AUC ${formatPercent(s.model_roc_auc ?? s.model_roc_auc_high)}`}
            progress={recallPer100}
            accent="#818CF8"
            description={`Populasi rentan cakupan: ${formatCompact(vulnSummary.data?.vulnerable_population)} jiwa (BPS)`}
          />
        </RevealSection>
      )}

      {/* ===================================================================
          3. WORKSPACE SPASIAL UTAMA: PETA 3D (8 KOL) + TOP 10 WILAYAH (4 KOL)
         =================================================================== */}
      <div className="grid items-stretch gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-between space-y-2 xl:col-span-8">
          {boundaries.error || mapHotspots.error ? (
            <ErrorState
              message={boundaries.error || mapHotspots.error}
              onRetry={() => {
                boundaries.refetch()
                mapHotspots.refetch()
              }}
            />
          ) : boundaries.loading ||
            mapHotspots.loading ||
            mapHotspots.data == null ||
            !mergedGeoJson ? (
            <MapSkeleton title="Menyiapkan peta komando 3D Nusantara..." />
          ) : (
            <HotspotMap
              compact
              heightClass="h-[380px] sm:h-[450px] xl:h-[505px]"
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

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-zinc-400">
            {focusedRecord || selectedDistrictMeta ? (
              <>
                <span className="truncate">
                  Sorotan 3D:{' '}
                  <span className="font-semibold text-white">
                    {(focusedRecord || selectedDistrictMeta).district_name}
                  </span>
                  {focusedRecord?.hotspot_count != null && (
                    <>
                      {' '}
                      · <span className="font-semibold text-orange-400">{formatNumber(focusedRecord.hotspot_count)} titik panas</span>
                    </>
                  )}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigateWithContext('/peta-iklim?tab=iklim')}
                    className="font-medium text-sky-400 hover:underline"
                  >
                    Analisis Cuaca Daerah →
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDistrict(null)}
                    className="inline-flex items-center gap-1 font-medium text-zinc-400 hover:text-white"
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                </div>
              </>
            ) : (
              <span>
                Klik petak kabupaten/kota pada peta untuk mengangkat poligon secara 3D dan membuka telemetri wilayah.
              </span>
            )}
          </div>
        </div>

        {/* PANEL SAMPING: PERINGKAT 10 WILAYAH TERPADAT */}
        <div id="peringkat" className="glass-bento flex flex-col justify-between p-5 xl:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-white">
                  10 Wilayah Terpadat ({year})
                </h3>
                <p className="mt-0.5 text-[12px] font-normal text-zinc-400">
                  {province ? `Provinsi ${province} · ` : ''}Klik baris untuk fokus 3D di peta
                </p>
              </div>
              {districtId && (
                <button
                  type="button"
                  onClick={() => selectDistrict(null)}
                  className="text-xs font-medium text-orange-400 hover:underline"
                >
                  Reset
                </button>
              )}
            </div>

            {topDistricts.error ? (
              <ErrorState message={topDistricts.error} onRetry={topDistricts.refetch} />
            ) : topDistricts.loading && !topDistricts.data ? (
              <PanelSkeleton height={380} />
            ) : (
              <div className="space-y-1.5">
                {topList.map((item, idx) => {
                  const pct = Math.max(6, Math.round(((item.hotspot_count || 0) / topDistrictMax) * 100))
                  const isSelected = String(item.district_id) === String(districtId)
                  const barTint =
                    isSelected
                      ? 'bg-orange-500/25'
                      : idx === 0
                        ? 'bg-red-500/18'
                        : idx < 3
                          ? 'bg-orange-500/14'
                          : 'bg-white/[0.045]'

                  return (
                    <button
                      key={item.district_id}
                      type="button"
                      onClick={() => selectDistrict(item)}
                      className={`relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-xl border px-3 py-2 text-left transition-all ${
                        isSelected
                          ? 'border-orange-500/60 bg-orange-500/12'
                          : 'border-white/7 bg-white/[0.025] hover:border-white/16 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div
                        className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-500 ${barTint}`}
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                        <span
                          className={`tabular-nums w-5 text-xs font-semibold ${
                            idx === 0 ? 'text-red-400' : idx < 3 ? 'text-orange-400' : 'text-zinc-500'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {idx < 3 && <Flame size={12} className="shrink-0 text-orange-400" />}
                            <span className="truncate text-[13px] font-medium text-zinc-100">
                              {item.district_name}
                            </span>
                          </div>
                          <p className="truncate text-[10.5px] font-normal text-zinc-500">
                            {item.province_name || 'Nasional'}
                          </p>
                        </div>
                      </div>

                      <span className="tabular-nums relative z-10 shrink-0 text-[12.5px] font-semibold text-orange-200">
                        <CountUpText value={formatNumber(item.hotspot_count)} />
                      </span>
                    </button>
                  )
                })}

                {topList.length === 0 && (
                  <p className="py-8 text-center text-xs text-zinc-500">
                    Tidak ada deteksi hotspot pada filter aktif.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-3 border-t border-white/8 pt-2.5 text-[11.5px] text-zinc-500">
            Total arsip 2018–2025: <span className="font-medium text-zinc-300">1.114.114</span> titik terpetakan di 519 wilayah.
          </div>
        </div>
      </div>

      {/* ===================================================================
          4. WORKSPACE TEMPORAL & KLIMATOLOGI: TREN (7 KOL) + IKLIM & PULAU (5 KOL)
         =================================================================== */}
      <RevealSection id="tren" stagger={0.07} className="grid items-stretch gap-5 xl:grid-cols-12">
        {/* KIRI: TREN TAHUNAN + DISTRIBUSI 12 BULAN */}
        <div className="glass-bento flex flex-col justify-between p-5 xl:col-span-7">
          {yearly.error ? (
            <ErrorState message={yearly.error} onRetry={yearly.refetch} />
          ) : yearly.loading && !yearly.data ? (
            <PanelSkeleton height={240} />
          ) : (
            <YearlyHotspotChart
              bare
              data={yearly.data || []}
              selectedYear={year}
              onSelectYear={setYear}
            />
          )}

          <div className="mt-4 border-t border-white/8 pt-4">
            <div className="mb-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-200">
                Distribusi Musiman ({year}) <span className="font-normal text-zinc-500">· Klik bulan untuk memfilter peta</span>
              </span>
              {month && (
                <button
                  type="button"
                  onClick={() => setMonth(null)}
                  className="font-medium text-orange-400 hover:underline"
                >
                  Semua Bulan
                </button>
              )}
            </div>

            {monthly.error ? (
              <ErrorState message={monthly.error} onRetry={monthly.refetch} />
            ) : monthly.loading && !monthly.data ? (
              <PanelSkeleton height={80} />
            ) : (
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                {(monthly.data || []).map((item) => {
                  const avail = item.archive_available
                  const val = item.hotspot_count ?? 0
                  const ratio = avail ? Math.max(10, Math.round((val / monthlyMax) * 100)) : 16
                  const isSelected = Number(month) === Number(item.month)
                  const barColor = !avail
                    ? '#27272A'
                    : val / monthlyMax >= 0.7
                      ? '#EF4444'
                      : val / monthlyMax >= 0.35
                        ? '#F97316'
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
                      className={`group flex flex-col items-center rounded-xl px-1 py-1.5 transition-all ${
                        isSelected
                          ? 'bg-orange-500/20 ring-1 ring-orange-500/60'
                          : avail
                            ? 'bg-white/[0.03] hover:bg-white/[0.07]'
                            : 'cursor-not-allowed opacity-40'
                      }`}
                    >
                      <div className="flex h-12 w-full items-end justify-center px-1">
                        <div
                          className="w-full max-w-[14px] rounded-t-xs transition-all duration-300"
                          style={{
                            height: `${ratio}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <span className="mt-1 text-[10.5px] font-medium text-zinc-200">
                        {formatShortMonth(item.month)}
                      </span>
                      <span className="tabular-nums text-[9.5px] text-zinc-500">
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
            )}
          </div>
        </div>

        {/* KANAN: INDIKATOR PEMICU IKLIM + SPEKTRUM 7 PULAU */}
        <div className="flex flex-col gap-5 xl:col-span-5">
          <div className="glass-bento p-5">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-white">
                  Faktor Pemicu Iklim
                </h3>
                <p className="mt-0.5 text-[12px] font-normal text-zinc-400">
                  Korelasi Spearman NASA POWER · {scopeLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithContext('/peta-iklim?tab=iklim')}
                className="text-xs font-medium text-sky-400 hover:underline"
              >
                Matriks Lengkap →
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {(insScoped.drivers || []).slice(0, 4).map((drv) => {
                const absR = drv.abs_correlation || 0
                const isHeat =
                  drv.variable === 'T2M_MAX' ||
                  drv.variable === 'WS10M' ||
                  (drv.correlation ?? 0) > 0
                const Icon = DRIVER_ICONS[drv.variable] || Droplets
                const accent = isHeat ? '#FB923C' : '#38BDF8'

                return (
                  <div
                    key={drv.variable}
                    className="well-3d p-3"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 truncate text-[12px] font-medium text-zinc-200">
                        <Icon size={13.5} style={{ color: accent }} />
                        <span className="truncate">{drv.label}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span className="tabular-nums text-[14px] font-semibold text-white">
                        {formatDecimal(drv.mean_value, 1)} {drv.unit}
                      </span>
                      <span className="tabular-nums text-[11px] font-medium" style={{ color: accent }}>
                        ρ {formatDecimal(drv.correlation, 2)}
                      </span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(8, Math.round(absR * 180)))}%`,
                          backgroundColor: accent,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* SPEKTRUM 7 GUGUS PULAU */}
          <div className="glass-bento flex-1 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15.5px] font-semibold tracking-[-0.01em] text-white">
                Porsi{' '}
                <span className="title-accent-ember ml-1">7 Gugus Pulau</span>
              </h3>
              <button
                type="button"
                onClick={() => navigateWithContext('/prediksi-model?tab=peringatan')}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:underline"
              >
                <span>Aktual vs Prediksi AI</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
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
                    className="h-full transition-opacity duration-300"
                    title={`${isl.island}: ${formatNumber(isl.hotspot_count)} titik (${String(isl.share_pct).replace('.', ',')}%)`}
                  />
                )
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {islandList.slice(0, 6).map((isl, idx) => {
                const color = ISLAND_COLORS[idx % ISLAND_COLORS.length]
                const isHighlighted = activeIslandHighlight === isl.island
                return (
                  <div
                    key={isl.island}
                    className={`rounded-xl border px-2.5 py-2 ${
                      isHighlighted
                        ? 'border-orange-500/45 bg-orange-500/12'
                        : 'border-white/7 bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate text-[11.5px] font-medium text-zinc-300">
                        {isl.island}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-1">
                      <span className="tabular-nums text-[13.5px] font-semibold text-white">
                        {String(isl.share_pct).replace('.', ',')}%
                      </span>
                      <span className="tabular-nums truncate text-[10px] text-zinc-500">
                        {formatCompact(isl.hotspot_count)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </RevealSection>
    </div>
  )
}
