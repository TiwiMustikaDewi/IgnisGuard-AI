import { useState } from 'react';

import {
  Thermometer,
  Droplets,
  CloudRain,
  Sprout,
  Info,
} from 'lucide-react';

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
} from 'recharts';

import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

import useApi from '../hooks/useApi';

import {
  formatNumber,
  formatMonth,
} from '../utils/formatters';

const TOOLTIP = {
  backgroundColor: '#172033',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#FFFFFF',
};

const LABELS = {
  T2M: 'Temperature',
  T2M_MAX: 'Max Temperature',
  T2M_MIN: 'Min Temperature',
  RH2M: 'Humidity',
  rainfall_monthly_mm: 'Rainfall',
  WS10M: 'Wind Speed',
  GWETTOP: 'Surface Soil',
  GWETROOT: 'Root Zone',
  hotspot_count: 'Hotspots',
};

function decimal(value, digits = 2) {
  return value == null
    ? 'N/A'
    : Number(value).toFixed(digits);
}

function Panel({
  title,
  description,
  children,
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">
        {title}
      </h2>

      <p className="mt-1 text-xs text-muted">
        {description}
      </p>

      <div className="mt-5 h-[320px]">
        {children}
      </div>
    </div>
  );
}

export default function Climate() {
  const [year, setYear] = useState(2025);

  const summary = useApi(
    '/api/climate/summary',
    { year }
  );

  const trend = useApi(
    '/api/climate/monthly-trend',
    { year }
  );

  const correlation = useApi(
    '/api/climate/correlation',
    { year }
  );

  const enso = useApi(
    '/api/climate/enso'
  );

  const requests = [
    summary,
    trend,
    correlation,
    enso,
  ];

  const loading = requests.some(
    (item) => item.loading
  );

  const error = requests.find(
    (item) => item.error
  )?.error;

  const data = summary.data;

  const monthlyData = (trend.data || []).map(
    (item) => ({
      ...item,
      monthName: formatMonth(item.month).slice(0, 3),
    })
  );

  const ensoData = enso.data || [];

  const variables =
    correlation.data?.variables || [];

  const matrix =
    correlation.data?.matrix || [];

  const hotspotCorrelations = matrix
    .filter(
      (item) =>
        item.variable_y === 'hotspot_count' &&
        item.variable_x !== 'hotspot_count' &&
        item.correlation != null
    )
    .sort(
      (a, b) =>
        Math.abs(b.correlation) -
        Math.abs(a.correlation)
    );

  const strongest = hotspotCorrelations[0];

  const peakMonth = [...monthlyData]
    .filter((item) => item.hotspot_count != null)
    .sort(
      (a, b) =>
        b.hotspot_count - a.hotspot_count
    )[0];

  return (
    <>
      <PageHeader
        eyebrow="Environmental Intelligence"
        title="Climate Intelligence"
        description="Explore historical climate conditions, ocean temperature anomalies, and their descriptive associations with satellite hotspot activity."
      >
        <select
          value={year}
          onChange={(event) =>
            setYear(Number(event.target.value))
          }
          className="rounded-lg border border-border bg-surface px-4 py-2 text-sm"
        >
          {Array.from(
            { length: 8 },
            (_, index) => 2025 - index
          ).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </PageHeader>

      {loading ? (
        <LoadingState message="Loading climate intelligence..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() =>
            requests.forEach(
              (item) => item.refetch()
            )
          }
        />
      ) : data ? (

        <div className="space-y-6">

          {/* KPI CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Mean Temperature"
              value={`${decimal(data.mean_temperature)} °C`}
              description={`NASA POWER · ${year}`}
              icon={Thermometer}
              color="#F97316"
            />

            <StatCard
              title="Mean Humidity"
              value={`${decimal(data.mean_humidity)}%`}
              description="Relative humidity"
              icon={Droplets}
              color="#38BDF8"
            />

            <StatCard
              title="Mean Monthly Rainfall"
              value={`${decimal(data.mean_monthly_rainfall)} mm`}
              description="Average monthly precipitation"
              icon={CloudRain}
              color="#60A5FA"
            />

            <StatCard
              title="Surface Soil Wetness"
              value={decimal(data.mean_surface_soil_wetness, 3)}
              description="NASA POWER wetness indicator"
              icon={Sprout}
              color="#22C55E"
            />

          </div>

          {/* TEMPERATURE AND HUMIDITY */}

          <div className="grid gap-6 xl:grid-cols-2">

            <Panel
              title="Monthly Temperature"
              description={`Temperature variation during ${year}`}
            >
              <ResponsiveContainer width="100%" height="100%">

                <LineChart data={monthlyData}>

                  <CartesianGrid
                    stroke="#334155"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="monthName"
                    stroke="#94A3B8"
                  />

                  <YAxis
                    stroke="#94A3B8"
                    domain={['auto', 'auto']}
                    unit="°C"
                  />

                  <Tooltip contentStyle={TOOLTIP} />

                  <Legend />

                  <Line
                    dataKey="temperature"
                    name="Mean Temperature"
                    stroke="#F97316"
                    strokeWidth={3}
                  />

                  <Line
                    dataKey="max_temperature"
                    name="Mean Maximum"
                    stroke="#EF4444"
                    strokeWidth={2}
                  />

                  <Line
                    dataKey="min_temperature"
                    name="Mean Minimum"
                    stroke="#38BDF8"
                    strokeWidth={2}
                  />

                </LineChart>

              </ResponsiveContainer>
            </Panel>

            <Panel
              title="Relative Humidity"
              description="Monthly average relative humidity"
            >
              <ResponsiveContainer width="100%" height="100%">

                <LineChart data={monthlyData}>

                  <CartesianGrid
                    stroke="#334155"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="monthName"
                    stroke="#94A3B8"
                  />

                  <YAxis
                    domain={[0, 100]}
                    unit="%"
                    stroke="#94A3B8"
                  />

                  <Tooltip contentStyle={TOOLTIP} />

                  <Line
                    dataKey="humidity"
                    name="Relative Humidity"
                    stroke="#38BDF8"
                    strokeWidth={3}
                  />

                </LineChart>

              </ResponsiveContainer>
            </Panel>

          </div>

          {/* RAINFALL AND HOTSPOTS */}

          <Panel
            title="Rainfall and Hotspot Activity"
            description="Descriptive comparison of precipitation and satellite detections"
          >

            <ResponsiveContainer width="100%" height="100%">

              <ComposedChart data={monthlyData}>

                <CartesianGrid
                  stroke="#334155"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="monthName"
                  stroke="#94A3B8"
                />

                <YAxis
                  yAxisId="rain"
                  stroke="#38BDF8"
                  unit=" mm"
                />

                <YAxis
                  yAxisId="hotspot"
                  orientation="right"
                  stroke="#F97316"
                />

                <Tooltip contentStyle={TOOLTIP} />

                <Legend />

                <Bar
                  yAxisId="rain"
                  dataKey="rainfall"
                  name="Rainfall (mm)"
                  fill="#38BDF8"
                  radius={[4, 4, 0, 0]}
                />

                <Line
                  yAxisId="hotspot"
                  dataKey="hotspot_count"
                  name="Hotspot Detections"
                  stroke="#F97316"
                  strokeWidth={3}
                  connectNulls={false}
                />

              </ComposedChart>

            </ResponsiveContainer>

          </Panel>

          {/* SOIL WETNESS */}

          <Panel
            title="Soil Wetness Dynamics"
            description="Surface and root-zone soil wetness indicators"
          >

            <ResponsiveContainer width="100%" height="100%">

              <LineChart data={monthlyData}>

                <CartesianGrid
                  stroke="#334155"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="monthName"
                  stroke="#94A3B8"
                />

                <YAxis
                  domain={[0, 1]}
                  stroke="#94A3B8"
                />

                <Tooltip contentStyle={TOOLTIP} />

                <Legend />

                <Line
                  dataKey="surface_soil_wetness"
                  name="Surface Soil Wetness"
                  stroke="#22C55E"
                  strokeWidth={3}
                />

                <Line
                  dataKey="root_zone_wetness"
                  name="Root Zone Wetness"
                  stroke="#38BDF8"
                  strokeWidth={3}
                />

              </LineChart>

            </ResponsiveContainer>

          </Panel>

          {/* ENSO */}

          <Panel
            title="Oceanic Niño Index"
            description="NOAA historical sea surface temperature anomalies, 2018–2025"
          >

            <ResponsiveContainer width="100%" height="100%">

              <BarChart data={ensoData}>

                <CartesianGrid
                  stroke="#334155"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="year_month"
                  stroke="#94A3B8"
                  interval={11}
                  fontSize={11}
                />

                <YAxis
                  stroke="#94A3B8"
                  unit="°C"
                />

                <Tooltip contentStyle={TOOLTIP} />

                <ReferenceLine
                  y={0.5}
                  stroke="#EF4444"
                  strokeDasharray="5 5"
                />

                <ReferenceLine
                  y={-0.5}
                  stroke="#38BDF8"
                  strokeDasharray="5 5"
                />

                <ReferenceLine
                  y={0}
                  stroke="#94A3B8"
                />

                <Bar
                  dataKey="oni"
                  name="ONI Anomaly"
                >

                  {ensoData.map((item, index) => (

                    <Cell
                      key={index}
                      fill={
                        item.oni >= 0.5
                          ? '#EF4444'
                          : item.oni <= -0.5
                            ? '#38BDF8'
                            : '#64748B'
                      }
                    />

                  ))}

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </Panel>

          <div className="rounded-xl border border-border bg-surface p-4">

            <p className="text-xs leading-relaxed text-muted">
              Red and blue bars represent warm and cold
              anomaly thresholds respectively. Individual
              monthly values do not establish official
              El Niño or La Niña episodes. ONI is used
              for descriptive analysis only.
            </p>

          </div>

          {/* CORRELATION HEATMAP */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <h2 className="text-lg font-semibold">
              Spearman Correlation Matrix
            </h2>

            <p className="mt-1 text-xs text-muted">
              Climate indicators and hotspot activity · {year}
            </p>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full border-separate border-spacing-1 text-center">

                <thead>

                  <tr>

                    <th className="p-2 text-xs text-muted">
                      Variable
                    </th>

                    {variables.map((variable) => (

                      <th
                        key={variable}
                        className="min-w-[75px] p-2 text-xs text-muted"
                      >
                        {LABELS[variable] || variable}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {variables.map((row) => (

                    <tr key={row}>

                      <th className="p-2 text-left text-xs text-muted">
                        {LABELS[row] || row}
                      </th>

                      {variables.map((column) => {

                        const value = matrix.find(
                          (item) =>
                            item.variable_x === row &&
                            item.variable_y === column
                        )?.correlation;

                        const color =
                          value == null
                            ? '#334155'
                            : value >= 0
                              ? `rgba(249,115,22,${0.15 + Math.abs(value) * 0.75})`
                              : `rgba(56,189,248,${0.15 + Math.abs(value) * 0.75})`;

                        return (

                          <td
                            key={column}
                            className="h-14 rounded-md text-xs font-semibold"
                            style={{
                              backgroundColor: color,
                            }}
                          >
                            {decimal(value)}
                          </td>

                        );

                      })}

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            <div className="mt-5 flex flex-wrap gap-5 text-xs">

              <span className="text-primary">
                Orange: Positive correlation
              </span>

              <span className="text-sky-400">
                Blue: Negative correlation
              </span>

              <span className="text-muted">
                Range: -1 to +1
              </span>

            </div>

            <p className="mt-4 text-xs text-muted">
              Observations: {formatNumber(
                correlation.data?.observations
              )}. Correlation does not establish causation.
            </p>

          </div>

          {/* ANALYTICAL INSIGHTS */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <Info
                size={22}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Environmental Intelligence Insights
              </h2>

            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">

              <div className="rounded-lg border border-border bg-background p-4">

                <h3 className="font-semibold">
                  Strongest Climate Association
                </h3>

                <p className="mt-2 text-sm text-muted">

                  {strongest
                    ? `${LABELS[strongest.variable_x] || strongest.variable_x} shows the largest absolute Spearman correlation with hotspot counts in ${year} (ρ = ${decimal(strongest.correlation, 3)}).`
                    : 'Correlation data unavailable.'}

                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-4">

                <h3 className="font-semibold">
                  Peak Activity Conditions
                </h3>

                <p className="mt-2 text-sm text-muted">

                  {peakMonth
                    ? `${formatMonth(peakMonth.month)} recorded ${formatNumber(peakMonth.hotspot_count)} hotspots, with mean rainfall of ${decimal(peakMonth.rainfall)} mm and humidity of ${decimal(peakMonth.humidity)}%.`
                    : 'Monthly observations unavailable.'}

                </p>

              </div>

            </div>

            <p className="mt-5 text-xs leading-relaxed text-muted">
              NASA POWER climate values represent
              representative geographic sample points.
              National summaries use unweighted means
              across these points, not area-weighted
              national climate estimates.
            </p>

          </div>

        </div>

      ) : null}
    </>
  );
}