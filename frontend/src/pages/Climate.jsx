import { useMemo, useState } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import HighlighterWipe from '../components/ui/HighlighterWipe'
import RevealSection from '../components/ui/RevealSection'
import ErrorState from '../components/ui/ErrorState'
import RegionFilterControls from '../components/ui/RegionFilterControls'
import ContextualJourneyLinks from '../components/ui/ContextualJourneyLinks'
import { KpiGridSkeleton, PanelSkeleton } from '../components/ui/Skeleton'

import useApi from '../hooks/useApi'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import {
  formatNumber,
  formatMonth,
  formatShortMonth,
  formatDecimal,
} from '../utils/formatters'

const TOOLTIP = {
  backgroundColor: 'rgba(255,255,255,0.96)',
  border: '1px solid #E2E8F0',
  borderRadius: '14px',
  color: '#0F172A',
}

const LABELS = {
  T2M: 'Suhu Rata-Rata',
  T2M_MAX: 'Suhu Maks',
  T2M_MIN: 'Suhu Min',
  RH2M: 'Kelembapan',
  rainfall_monthly_mm: 'Curah Hujan',
  WS10M: 'Kecepatan Angin',
  GWETTOP: 'Kelembapan Tanah Atas',
  GWETROOT: 'Kelembapan Akar',
  hotspot_count: 'Titik Panas',
}

function Panel({ title, description, children }) {
  return (
    <RevealSection className="ios-card min-w-0 p-5">
      <div>
        <h2 className="text-base font-bold text-[#0F172A] md:text-lg">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-[#475569]">{description}</p>
      </div>
      <div className="mt-5 h-[290px]">{children}</div>
    </RevealSection>
  )
}

export default function Climate({ embedded = false }) {
  const {
    year,
    month,
    province,
    districtId,
    selectedDistrictMeta,
  } = useAnalyticalContext()

  const [correlationScope, setCorrelationScope] = useState('selected_year')
  const [selectedPair, setSelectedPair] = useState(null)

  const summary = useApi('/api/climate/summary', {
    year,
    month: month ?? undefined,
    province,
    district_id: districtId,
  })
  const trend = useApi('/api/climate/monthly-trend', {
    year,
    province,
    district_id: districtId,
  })
  const correlation = useApi('/api/climate/correlation', {
    year: correlationScope === 'selected_year' ? year : undefined,
    province,
    district_id: districtId,
  })
  const enso = useApi('/api/climate/enso', {})

  const data = summary.data
  const monthlyData = useMemo(
    () =>
      (trend.data || []).map((item) => ({
        ...item,
        monthName: formatShortMonth(item.month),
      })),
    [trend.data],
  )
  const ensoData = useMemo(() => enso.data || [], [enso.data])
  const variables = useMemo(
    () => correlation.data?.variables || [],
    [correlation.data],
  )
  const matrix = useMemo(() => correlation.data?.matrix || [], [correlation.data])

  const hotspotCorrelations = useMemo(
    () =>
      matrix
        .filter(
          (item) =>
            item.variable_y === 'hotspot_count' &&
            item.variable_x !== 'hotspot_count' &&
            item.correlation != null,
        )
        .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation)),
    [matrix],
  )

  const strongest = hotspotCorrelations[0]
  const peakMonth = useMemo(
    () =>
      [...monthlyData]
        .filter((item) => item.hotspot_count != null)
        .sort((a, b) => b.hotspot_count - a.hotspot_count)[0],
    [monthlyData],
  )

  const scopeLabel = selectedDistrictMeta?.district_name
    ? `${selectedDistrictMeta.district_name} (Titik sampel representatif wilayah)`
    : province
      ? `${province} (Rata-rata titik sampel dalam provinsi)`
      : 'Indonesia (Rata-rata titik sampel nasional)'

  return (
    <div className="space-y-6">
      {embedded ? (
        <div className="ios-card p-4">
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </div>
      ) : (
        <PageHeader
          eyebrow="03 · Kondisi Iklim & Atmosfer"
          title="Analisis Iklim, Tanah &"
          highlightText="Indeks ENSO"
          description="Amati dinamika suhu udara, curah hujan, kelembapan relatif, kecepatan angin, kebasahan tanah permukaan dan akar, indeks ENSO (NOAA ONI), serta keterkaitannya dengan aktivitas titik panas."
        >
          <RegionFilterControls showYear showMonth showProvince showDistrict />
        </PageHeader>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#BAE6FD] bg-gradient-to-r from-[#F0F9FF] via-white to-[#FFFBEB] px-4 py-3 text-xs text-[#0F172A]">
        <span>
          <strong className="text-[#0369A1]">Artinya:</strong> Kondisi udara panas, minim hujan, dan tanah permukaan yang kering berkaitan erat dengan meningkatnya kemunculan titik panas pada wilayah <strong>{scopeLabel}</strong> ({month ? `${formatMonth(month)} ${year}` : `Sepanjang ${year}`}).
        </span>
      </div>

      {/* 6 KARTU INDIKATOR IKLIM */}
      {summary.loading ? (
        <KpiGridSkeleton count={6} />
      ) : summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : data ? (
        <RevealSection
          stagger={0.05}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        >
          <StatCard
            variant="featured"
            featuredTone="ember"
            title="Suhu Rata-Rata"
            value={`${formatDecimal(data.mean_temperature)} °C`}
            description={`Min ${formatDecimal(data.mean_min_temperature)} °C · Maks ${formatDecimal(data.mean_max_temperature)} °C`}
          />
          <StatCard
            title="Kelembapan Relatif"
            value={`${formatDecimal(data.mean_humidity)}%`}
            description="Kelembapan udara 2 meter"
            accent="#0284C7"
          />
          <StatCard
            title="Curah Hujan Bulanan"
            value={`${formatDecimal(data.mean_monthly_rainfall)} mm`}
            description="Rata-rata presipitasi bulanan"
            accent="#0369A1"
          />
          <StatCard
            title="Kecepatan Angin (10m)"
            value={`${formatDecimal(data.mean_wind_speed)} m/s`}
            description="Kecepatan angin 10 meter"
            accent="#D97706"
          />
          <StatCard
            title="Kebasahan Tanah Atas"
            value={formatDecimal(data.mean_surface_soil_wetness, 3)}
            description="Indeks GWETTOP (skala 0–1)"
            accent="#16A34A"
          />
          <StatCard
            title="Kebasahan Zona Akar"
            value={formatDecimal(data.mean_root_zone_wetness, 3)}
            description="Indeks GWETROOT (skala 0–1)"
            accent="#4F46E5"
          />
        </RevealSection>
      ) : null}

      {/* GRAFIK BULANAN */}
      {trend.loading ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <PanelSkeleton height={290} />
          <PanelSkeleton height={290} />
        </div>
      ) : trend.error ? (
        <ErrorState message={trend.error} onRetry={trend.refetch} />
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-2">
            <Panel
              title="Variasi Suhu Udara Bulanan"
              description={`Suhu rata-rata, maksimum, dan minimum tahun ${year}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke="#475569" fontSize={11} />
                  <YAxis stroke="#475569" domain={['auto', 'auto']} unit="°C" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend />
                  <Line
                    dataKey="temperature"
                    name="Rata-Rata"
                    stroke="#EA580C"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="max_temperature"
                    name="Maksimum"
                    stroke="#DC2626"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="min_temperature"
                    name="Minimum"
                    stroke="#0284C7"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Panel>

            <Panel
              title="Kelembapan Relatif & Kecepatan Angin"
              description={`Perbandingan kelembapan (%) dan kecepatan angin (m/s) tahun ${year}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke="#475569" fontSize={11} />
                  <YAxis
                    yAxisId="rh"
                    domain={[0, 100]}
                    unit="%"
                    stroke="#0284C7"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="ws"
                    orientation="right"
                    unit=" m/s"
                    stroke="#D97706"
                    fontSize={11}
                  />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend />
                  <Line
                    yAxisId="rh"
                    dataKey="humidity"
                    name="Kelembapan (%)"
                    stroke="#0284C7"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="ws"
                    dataKey="wind_speed"
                    name="Angin (m/s)"
                    stroke="#D97706"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel
              title="Curah Hujan dan Aktivitas Titik Panas"
              description="Saat hujan biru menurun tajam, deteksi titik panas merah cenderung meningkat"
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke="#475569" fontSize={11} />
                  <YAxis yAxisId="rain" stroke="#0284C7" unit=" mm" fontSize={11} />
                  <YAxis yAxisId="hotspot" orientation="right" stroke="#DC2626" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend />
                  <Bar
                    yAxisId="rain"
                    dataKey="rainfall"
                    name="Curah Hujan (mm)"
                    fill="#0284C7"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="hotspot"
                    dataKey="hotspot_count"
                    name="Titik Panas"
                    stroke="#DC2626"
                    strokeWidth={3}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Panel>

            <Panel
              title="Dinamika Kebasahan Tanah"
              description="Indikator kebasahan permukaan (GWETTOP) dan zona akar (GWETROOT)"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke="#475569" fontSize={11} />
                  <YAxis domain={[0, 1]} stroke="#475569" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend />
                  <Line
                    dataKey="surface_soil_wetness"
                    name="Tanah Permukaan"
                    stroke="#0284C7"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="root_zone_wetness"
                    name="Zona Akar"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Panel>
          </div>
        </>
      )}

      {/* ENSO */}
      {enso.loading ? (
        <PanelSkeleton height={290} />
      ) : enso.error ? (
        <ErrorState message={enso.error} onRetry={enso.refetch} />
      ) : (
        <div className="space-y-3">
          <Panel
            title="Indeks Niño Oseanik (NOAA ONI, 2018–2025)"
            description="Oranye/Merah (+0,5°C ke atas) menandai fase hangat El Niño yang memicu kemarau lebih kering; Biru (-0,5°C ke bawah) menandai fase basah La Niña"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ensoData}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year_month" stroke="#475569" interval={11} fontSize={11} />
                <YAxis stroke="#475569" unit="°C" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP} />
                <ReferenceLine y={0.5} stroke="#DC2626" strokeDasharray="5 5" />
                <ReferenceLine y={-0.5} stroke="#0284C7" strokeDasharray="5 5" />
                <ReferenceLine y={0} stroke="#94A3B8" />
                <Bar dataKey="oni" name="Anomali ONI" isAnimationActive={false}>
                  {ensoData.map((item) => {
                    const isSelectedYear = item.year === year
                    return (
                      <Cell
                        key={item.year_month}
                        fill={
                          item.oni >= 0.5
                            ? '#DC2626'
                            : item.oni <= -0.5
                              ? '#0284C7'
                              : '#94A3B8'
                        }
                        fillOpacity={isSelectedYear ? 1 : 0.35}
                      />
                    )
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <p className="ios-card px-4 py-3 text-xs leading-relaxed text-[#475569]">
            Batang yang disorot penuh menandai tahun {year}. Nilai di atas +0,5°C menandai fase anomali hangat dan di bawah -0,5°C menandai anomali dingin; nilai satu bulan saja tidak otomatis menetapkan episode El Niño/La Niña resmi.
          </p>
        </div>
      )}

      {/* MATRIKS KORELASI SPEARMAN */}
      {correlation.loading ? (
        <PanelSkeleton height={340} />
      ) : correlation.error ? (
        <ErrorState message={correlation.error} onRetry={correlation.refetch} />
      ) : (
        <RevealSection className="ios-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Matriks Korelasi <HighlighterWipe tone="amber">Spearman</HighlighterWipe>
              </h2>
              <p className="mt-0.5 text-xs text-[#475569]">
                Keterkaitan peringkat antarvariabel iklim dan jumlah titik panas ·{' '}
                {correlationScope === 'selected_year' ? year : '2018–2025'} ·{' '}
                {formatNumber(correlation.data?.observations)} observasi
              </p>
            </div>

            <div className="well-3d inline-flex gap-1 p-1 text-xs">
              <button
                type="button"
                onClick={() => setCorrelationScope('selected_year')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
                  correlationScope === 'selected_year'
                    ? 'btn-3d-forest text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Tahun {year}
              </button>
              <button
                type="button"
                onClick={() => setCorrelationScope('all_years')}
                className={`rounded-full px-3.5 py-1.5 font-semibold transition-all ${
                  correlationScope === 'all_years'
                    ? 'btn-3d-forest text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Semua Tahun (2018–2025)
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs font-medium text-[#184D37]">
            Klik salah satu sel di matriks korelasi untuk membaca interpretasi keterkaitan pasangan variabel secara spesifik.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-center">
              <thead>
                <tr>
                  <th className="p-2 text-left text-xs font-semibold text-[#475569]">
                    Variabel
                  </th>
                  {variables.map((variable) => (
                    <th
                      key={variable}
                      className="min-w-[82px] p-2 text-xs font-semibold text-[#475569]"
                    >
                      {LABELS[variable] || variable}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {variables.map((row) => (
                  <tr key={row}>
                    <th className="p-2 text-left text-xs font-semibold text-[#0F172A]">
                      {LABELS[row] || row}
                    </th>
                    {variables.map((column) => {
                      const value = matrix.find(
                        (item) =>
                          item.variable_x === row && item.variable_y === column,
                      )?.correlation
                      const absVal = value == null ? 0 : Math.abs(value)
                      const bg =
                        value == null
                          ? '#E2E8F0'
                          : value >= 0
                            ? `rgba(234, 88, 12, ${0.14 + absVal * 0.65})`
                            : `rgba(2, 132, 199, ${0.14 + absVal * 0.65})`
                      const textColor = absVal > 0.52 && value < 0 ? '#FFFFFF' : '#0F172A'
                      const isActiveCell =
                        selectedPair?.row === row && selectedPair?.column === column
                      return (
                        <td
                          key={column}
                          onClick={() =>
                            setSelectedPair({ row, column, value })
                          }
                          className={`tabular-nums h-12 cursor-pointer rounded-xl text-xs font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-transform hover:scale-[1.04] ${
                            isActiveCell ? 'ring-2 ring-[#0F172A] ring-offset-1' : ''
                          }`}
                          style={{ backgroundColor: bg, color: textColor }}
                        >
                          {formatDecimal(value)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(() => {
            const pair = selectedPair
              ? selectedPair
              : strongest
                ? {
                    row: strongest.variable_x,
                    column: strongest.variable_y,
                    value: strongest.correlation,
                  }
                : null
            if (!pair || pair.value == null) return null
            const absR = Math.abs(pair.value)
            const strength =
              absR >= 0.7
                ? 'Sangat Kuat'
                : absR >= 0.4
                  ? 'Cukup Kuat'
                  : absR >= 0.2
                    ? 'Moderat / Lemah'
                    : 'Sangat Lemah'
            const dir =
              pair.value >= 0
                ? 'Searah (+) — kenaikan variabel pertama cenderung diikuti kenaikan variabel kedua'
                : 'Berlawanan (-) — kenaikan variabel pertama cenderung diikuti penurunan variabel kedua'
            return (
              <div className="well-3d mt-4 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#184D37]">
                  {selectedPair ? 'Pembaca Sel Matriks Terpilih' : 'Sorotan Keterkaitan Terkuat terhadap Titik Panas'}
                </p>
                <p className="mt-1 text-sm font-bold text-[#0F172A]">
                  {LABELS[pair.row] || pair.row} ↔ {LABELS[pair.column] || pair.column} :{' '}
                  <span className="text-[#EA580C]">ρ = {formatDecimal(pair.value, 3)}</span>{' '}
                  <span className="text-xs font-semibold text-[#475569]">({strength})</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  {dir}. Nilai peringkat Spearman ini bersifat deskriptif pada data {correlationScope === 'selected_year' ? `tahun ${year}` : '2018–2025'} dan bukan bukti kausalitas langsung.
                </p>
              </div>
            )
          })()}

          <div className="mt-4 flex flex-wrap gap-5 text-xs font-medium">
            <span className="text-[#EA580C]">Oranye Bara: Korelasi searah (+)</span>
            <span className="text-[#0284C7]">Biru Atmosfer: Korelasi berlawanan (-)</span>
            <span className="text-[#475569]">
              Korelasi hanya menunjukkan keterkaitan deskriptif, bukan hubungan sebab-akibat.
            </span>
          </div>
        </RevealSection>
      )}

      {/* WAWASAN LINGKUNGAN & LANJUTKAN ANALISIS */}
      <RevealSection className="ios-card p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">
          Ringkasan Pola Iklim &amp; Hotspot
        </h2>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Keterkaitan Iklim Terkuat (Deskriptif)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              {strongest
                ? `Variabel ${LABELS[strongest.variable_x] || strongest.variable_x} memiliki nilai korelasi peringkat Spearman tertinggi terhadap titik panas (ρ = ${formatDecimal(strongest.correlation, 3)}). Nilai ini menunjukkan keterkaitan pola, bukan bukti sebab-akibat langsung.`
                : 'Data korelasi belum tersedia untuk filter ini.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Kondisi Saat Bulan Puncak ({year})
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
              {peakMonth
                ? `Pada ${formatMonth(peakMonth.month)}, tercatat ${formatNumber(peakMonth.hotspot_count)} titik panas dengan rata-rata curah hujan ${formatDecimal(peakMonth.rainfall)} mm dan kelembapan ${formatDecimal(peakMonth.humidity)}%.`
                : 'Data bulanan tidak tersedia untuk filter ini.'}
            </p>
          </div>
        </div>

        <ContextualJourneyLinks
          keys={['geospatial', 'early-warning', 'vulnerability', 'mitigation']}
        />
      </RevealSection>
    </div>
  )
}
