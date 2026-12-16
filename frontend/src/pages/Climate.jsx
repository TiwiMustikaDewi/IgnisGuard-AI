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
  backgroundColor: 'rgba(15, 18, 26, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#F4F4F5',
  boxShadow: '0 16px 32px rgba(0, 0, 0, 0.65)',
}

const GRID_COLOR = 'rgba(255, 255, 255, 0.06)'
const AXIS_COLOR = '#A1A1AA'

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
    <RevealSection className="glass-bento min-w-0 p-5">
      <div>
        <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-white">
          {title}
        </h3>
        <p className="mt-0.5 text-[12.5px] font-normal text-zinc-400">{description}</p>
      </div>
      <div className="mt-4 h-[280px]">{children}</div>
    </RevealSection>
  )
}

export default function Climate({ embedded = false, hideFilterBar = false }) {
  const {
    year,
    month,
    province,
    districtId,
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

  return (
    <div className="space-y-5">
      {!hideFilterBar &&
        (embedded ? (
          <div className="glass-bento p-3.5">
            <RegionFilterControls showYear showMonth showProvince showDistrict />
          </div>
        ) : (
          <PageHeader
            eyebrow="03 · Kondisi Iklim & Atmosfer"
            title="Analisis Iklim, Tanah &"
            accentText="Indeks ENSO"
            accentTone="sky"
            description="Dinamika suhu udara, presipitasi, kelembapan tanah NASA POWER, indeks NOAA ONI, dan korelasi Spearman."
          >
            <RegionFilterControls showYear showMonth showProvince showDistrict />
          </PageHeader>
        ))}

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
            description={`Min ${formatDecimal(data.mean_min_temperature)}° · Maks ${formatDecimal(data.mean_max_temperature)}°`}
          />
          <StatCard
            title="Kelembapan Relatif"
            value={`${formatDecimal(data.mean_humidity)}%`}
            description="Kelembapan udara 2m"
            accent="#38BDF8"
          />
          <StatCard
            title="Curah Hujan Bulanan"
            value={`${formatDecimal(data.mean_monthly_rainfall)} mm`}
            description="Rata-rata presipitasi"
            accent="#0EA5E9"
          />
          <StatCard
            title="Kecepatan Angin"
            value={`${formatDecimal(data.mean_wind_speed)} m/s`}
            description="Ketinggian 10 meter"
            accent="#F59E0B"
          />
          <StatCard
            title="Kebasahan Tanah Atas"
            value={formatDecimal(data.mean_surface_soil_wetness, 3)}
            description="Indeks GWETTOP (0–1)"
            accent="#22C55E"
          />
          <StatCard
            title="Kebasahan Zona Akar"
            value={formatDecimal(data.mean_root_zone_wetness, 3)}
            description="Indeks GWETROOT (0–1)"
            accent="#818CF8"
          />
        </RevealSection>
      ) : null}

      {trend.loading ? (
        <div className="grid gap-5 xl:grid-cols-2">
          <PanelSkeleton height={280} />
          <PanelSkeleton height={280} />
        </div>
      ) : trend.error ? (
        <ErrorState message={trend.error} onRetry={trend.refetch} />
      ) : (
        <>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel
              title="Variasi Suhu Udara Bulanan"
              description={`Suhu rata-rata, maksimum, dan minimum tahun ${year}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke={AXIS_COLOR} fontSize={11} />
                  <YAxis stroke={AXIS_COLOR} domain={['auto', 'auto']} unit="°C" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    dataKey="temperature"
                    name="Rata-Rata"
                    stroke="#F97316"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="max_temperature"
                    name="Maksimum"
                    stroke="#EF4444"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="min_temperature"
                    name="Minimum"
                    stroke="#38BDF8"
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
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke={AXIS_COLOR} fontSize={11} />
                  <YAxis
                    yAxisId="rh"
                    domain={[0, 100]}
                    unit="%"
                    stroke="#38BDF8"
                    fontSize={11}
                  />
                  <YAxis
                    yAxisId="ws"
                    orientation="right"
                    unit=" m/s"
                    stroke="#F59E0B"
                    fontSize={11}
                  />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    yAxisId="rh"
                    dataKey="humidity"
                    name="Kelembapan (%)"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="ws"
                    dataKey="wind_speed"
                    name="Angin (m/s)"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel
              title="Curah Hujan & Aktivitas Titik Panas"
              description="Penurunan presipitasi bulanan beriringan dengan lonjakan deteksi termal"
            >
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={monthlyData}>
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke={AXIS_COLOR} fontSize={11} />
                  <YAxis yAxisId="rain" stroke="#38BDF8" unit=" mm" fontSize={11} />
                  <YAxis yAxisId="hotspot" orientation="right" stroke="#EF4444" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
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
                    stroke="#F97316"
                    strokeWidth={2.5}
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
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="monthName" stroke={AXIS_COLOR} fontSize={11} />
                  <YAxis domain={[0, 1]} stroke={AXIS_COLOR} fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    dataKey="surface_soil_wetness"
                    name="Tanah Permukaan"
                    stroke="#38BDF8"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="root_zone_wetness"
                    name="Zona Akar"
                    stroke="#818CF8"
                    strokeWidth={2.5}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Panel>
          </div>
        </>
      )}

      {enso.loading ? (
        <PanelSkeleton height={280} />
      ) : enso.error ? (
        <ErrorState message={enso.error} onRetry={enso.refetch} />
      ) : (
        <Panel
          title="Indeks Niño Oseanik (NOAA ONI, 2018–2025)"
          description={`Sorotan penuh menandai tahun ${year} · ≥ +0,5°C anomali hangat (El Niño) · ≤ -0,5°C anomali dingin (La Niña)`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ensoData}>
              <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year_month" stroke={AXIS_COLOR} interval={11} fontSize={11} />
              <YAxis stroke={AXIS_COLOR} unit="°C" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP} />
              <ReferenceLine y={0.5} stroke="#EF4444" strokeDasharray="5 5" />
              <ReferenceLine y={-0.5} stroke="#38BDF8" strokeDasharray="5 5" />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" />
              <Bar dataKey="oni" name="Anomali ONI" isAnimationActive={false}>
                {ensoData.map((item) => {
                  const isSelectedYear = item.year === year
                  return (
                    <Cell
                      key={item.year_month}
                      fill={
                        item.oni >= 0.5
                          ? '#F97316'
                          : item.oni <= -0.5
                            ? '#38BDF8'
                            : '#64748B'
                      }
                      fillOpacity={isSelectedYear ? 1 : 0.3}
                    />
                  )
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      )}

      {correlation.loading ? (
        <PanelSkeleton height={340} />
      ) : correlation.error ? (
        <ErrorState message={correlation.error} onRetry={correlation.refetch} />
      ) : (
        <RevealSection className="glass-bento p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[17px] font-semibold tracking-[-0.005em] text-white">
                Matriks Korelasi{' '}
                <span className="title-accent-ember ml-1">Spearman</span>
              </h3>
              <p className="mt-0.5 text-[12.5px] text-zinc-400">
                {correlationScope === 'selected_year' ? `Tahun ${year}` : 'Periode 2018–2025'} ·{' '}
                {formatNumber(correlation.data?.observations)} observasi · Klik sel untuk detail pasangan variabel
              </p>
            </div>

            <div className="glass-nav-capsule inline-flex gap-1 rounded-full p-1 text-xs">
              <button
                type="button"
                onClick={() => setCorrelationScope('selected_year')}
                className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${
                  correlationScope === 'selected_year'
                    ? 'glass-nav-pill-active font-semibold text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Tahun {year}
              </button>
              <button
                type="button"
                onClick={() => setCorrelationScope('all_years')}
                className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${
                  correlationScope === 'all_years'
                    ? 'glass-nav-pill-active font-semibold text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                2018–2025
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-center">
              <thead>
                <tr>
                  <th className="p-2 text-left text-xs font-medium text-zinc-400">
                    Variabel
                  </th>
                  {variables.map((variable) => (
                    <th
                      key={variable}
                      className="min-w-[82px] p-2 text-xs font-medium text-zinc-400"
                    >
                      {LABELS[variable] || variable}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {variables.map((row) => (
                  <tr key={row}>
                    <th className="p-2 text-left text-xs font-medium text-zinc-200">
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
                          ? 'rgba(255,255,255,0.04)'
                          : value >= 0
                            ? `rgba(249, 115, 22, ${0.12 + absVal * 0.65})`
                            : `rgba(56, 189, 248, ${0.12 + absVal * 0.65})`
                      const isActiveCell =
                        selectedPair?.row === row && selectedPair?.column === column
                      return (
                        <td
                          key={column}
                          onClick={() =>
                            setSelectedPair({ row, column, value })
                          }
                          className={`tabular-nums h-11 cursor-pointer rounded-xl text-xs font-semibold text-white transition-transform hover:scale-[1.03] ${
                            isActiveCell ? 'ring-2 ring-orange-400' : ''
                          }`}
                          style={{ backgroundColor: bg }}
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
                    ? 'Moderat'
                    : 'Lemah'
            const dir =
              pair.value >= 0
                ? 'Korelasi searah (+) — kenaikan variabel pertama cenderung diikuti kenaikan variabel kedua'
                : 'Korelasi berlawanan (-) — kenaikan variabel pertama cenderung diikuti penurunan variabel kedua'
            return (
              <div className="well-3d mt-4 p-4">
                <p className="text-[10.5px] font-medium uppercase tracking-wider text-orange-400">
                  {selectedPair ? 'Interpretasi Sel Terpilih' : 'Keterkaitan Terkuat Terhadap Hotspot'}
                </p>
                <p className="mt-1 text-[13.5px] font-semibold text-white">
                  {LABELS[pair.row] || pair.row} ↔ {LABELS[pair.column] || pair.column} :{' '}
                  <span className="text-orange-400">ρ = {formatDecimal(pair.value, 3)}</span>{' '}
                  <span className="text-xs font-normal text-zinc-400">({strength})</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {dir} (asosiasi deskriptif, bukan pembuktian sebab-akibat langsung).
                </p>
              </div>
            )
          })()}

          <div className="mt-4 grid gap-3 border-t border-white/8 pt-4 md:grid-cols-2">
            <div className="well-3d p-3.5">
              <h4 className="text-xs font-semibold text-zinc-200">
                Pemicu Klimatologi Dominan
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                {strongest
                  ? `${LABELS[strongest.variable_x] || strongest.variable_x} menunjukkan korelasi tertinggi terhadap titik panas (ρ = ${formatDecimal(strongest.correlation, 3)}).`
                  : 'Data korelasi belum tersedia untuk filter ini.'}
              </p>
            </div>
            <div className="well-3d p-3.5">
              <h4 className="text-xs font-semibold text-zinc-200">
                Puncak Aktivitas ({year})
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                {peakMonth
                  ? `${formatMonth(peakMonth.month)} mencatat ${formatNumber(peakMonth.hotspot_count)} titik panas (curah hujan ${formatDecimal(peakMonth.rainfall)} mm, kelembapan ${formatDecimal(peakMonth.humidity)}%).`
                  : 'Data bulanan tidak tersedia untuk filter ini.'}
              </p>
            </div>
          </div>

          <ContextualJourneyLinks
            keys={['geospatial', 'early-warning', 'vulnerability', 'mitigation']}
          />
        </RevealSection>
      )}
    </div>
  )
}
