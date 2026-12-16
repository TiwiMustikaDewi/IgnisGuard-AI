import { useState } from 'react';

import {
  Flame,
  MapPin,
  Radar,
  BrainCircuit,
  Lightbulb,
  Database,
  ShieldCheck,
} from 'lucide-react';

import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

import YearlyHotspotChart from '../components/charts/YearlyHotspotChart';
import MonthlyHotspotChart from '../components/charts/MonthlyHotspotChart';
import TopDistrictChart from '../components/charts/TopDistrictChart';

import useApi from '../hooks/useApi';

import {
  formatNumber,
  formatPercent,
  formatMonth,
} from '../utils/formatters';

export default function Overview() {
  const [year, setYear] = useState(2025);

  const summary = useApi(
    '/api/overview/summary',
    { year }
  );

  const yearly = useApi(
    '/api/overview/yearly-trend'
  );

  const monthly = useApi(
    '/api/overview/monthly-trend',
    { year }
  );

  const districts = useApi(
    '/api/overview/top-districts',
    { year, limit: 10 }
  );

  const requests = [
    summary,
    yearly,
    monthly,
    districts,
  ];

  const loading = requests.some(
    (request) => request.loading
  );

  const error = requests.find(
    (request) => request.error
  )?.error;

  const retryAll = () => {
    requests.forEach(
      (request) => request.refetch()
    );
  };

  const data = summary.data;

  const availableMonths = (monthly.data || [])
    .filter((item) => item.hotspot_count != null);

  const peakMonth = [...availableMonths]
    .sort((a, b) => b.hotspot_count - a.hotspot_count)[0];

  const topDistrict = districts.data?.[0];

  const previousYear = yearly.data?.find(
    (item) => item.year === year - 1
  );

  const currentYear = yearly.data?.find(
    (item) => item.year === year
  );

  const yearlyChange =
    previousYear &&
    currentYear &&
    previousYear.hotspot_count > 0 &&
    previousYear.available_months === 12 &&
    currentYear.available_months === 12
      ? (
          (
            currentYear.hotspot_count -
            previousYear.hotspot_count
          ) / previousYear.hotspot_count
        ) * 100
      : null;

  return (
    <>
      <PageHeader
        eyebrow="National Intelligence"
        title="Wildfire Intelligence Overview"
        description="Integrated satellite, climate, predictive, and demographic intelligence for wildfire mitigation planning across Indonesia."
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
        <LoadingState />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={retryAll}
        />
      ) : data ? (
        <div className="space-y-6">

          {/* KPI CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Hotspot Detections"
              value={formatNumber(data.total_hotspots)}
              description={`${year} · NASA FIRMS`}
              icon={Flame}
            />

            <StatCard
              title="Geospatial Features"
              value={formatNumber(data.district_features)}
              description={`${formatNumber(
                data.districts_with_detections
              )} features with recorded detections`}
              icon={MapPin}
              color="#38BDF8"
            />

            <StatCard
              title="High Class Recall"
              value={formatPercent(data.model_high_recall)}
              description="2025 held-out test · XGBoost"
              icon={Radar}
              color="#22C55E"
            />

            <StatCard
              title="High Class F2"
              value={formatPercent(data.model_high_f2)}
              description="2025 held-out test · XGBoost"
              icon={BrainCircuit}
              color="#A78BFA"
            />

          </div>

          {/* ARCHIVE INFORMATION */}

          {year === 2018 && (
            <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-warning">
              The 2018 satellite archive covers April to
              December only. Annual comparisons involving
              2018 require caution.
            </div>
          )}

          {/* HISTORICAL TREND */}

          <YearlyHotspotChart
            data={yearly.data || []}
          />

          {/* MONTHLY AND REGIONAL ANALYSIS */}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

            <MonthlyHotspotChart
              data={monthly.data || []}
              year={year}
            />

            <TopDistrictChart
              data={districts.data || []}
              year={year}
            />

          </div>

          {/* ANALYTICAL INSIGHTS */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <Lightbulb
                className="text-warning"
                size={24}
              />

              <div>
                <h2 className="text-lg font-semibold">
                  Key Analytical Insights
                </h2>

                <p className="text-xs text-muted">
                  Automatically generated from historical data
                </p>
              </div>

            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-3">

              <div className="rounded-lg border border-border bg-background p-4">

                <p className="text-xs font-semibold text-primary">
                  01 · SEASONAL PATTERN
                </p>

                <h3 className="mt-3 font-semibold">
                  {peakMonth
                    ? formatMonth(peakMonth.month)
                    : 'Unavailable'}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {peakMonth
                    ? `${formatMonth(peakMonth.month)} recorded the highest monthly hotspot count in ${year}, with ${formatNumber(peakMonth.hotspot_count)} detections.`
                    : 'Monthly archive data is unavailable.'}
                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-4">

                <p className="text-xs font-semibold text-primary">
                  02 · SPATIAL CONCENTRATION
                </p>

                <h3 className="mt-3 font-semibold">
                  {topDistrict?.district_name || 'Unavailable'}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {topDistrict
                    ? `${topDistrict.district_name} recorded ${formatNumber(topDistrict.hotspot_count)} hotspot detections, the highest count among geographic features in ${year}.`
                    : 'Regional hotspot data is unavailable.'}
                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-4">

                <p className="text-xs font-semibold text-primary">
                  03 · ANNUAL CHANGE
                </p>

                <h3 className="mt-3 font-semibold">
                  {yearlyChange === null
                    ? 'Not comparable'
                    : `${yearlyChange > 0 ? '+' : ''}${yearlyChange.toFixed(2)}%`}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {yearlyChange === null
                    ? 'A complete and comparable previous-year archive is required.'
                    : `Recorded hotspot detections ${yearlyChange >= 0 ? 'increased' : 'decreased'} by ${Math.abs(yearlyChange).toFixed(2)}% compared with ${year - 1}.`}
                </p>

              </div>

            </div>

          </div>

          {/* MITIGATION RECOMMENDATIONS */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <ShieldCheck
                size={24}
                className="text-success"
              />

              <h2 className="text-lg font-semibold">
                Recommended Planning Actions
              </h2>

            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">

              <div className="rounded-lg border border-border bg-background p-4">

                <h3 className="font-semibold">
                  Seasonal Preparedness
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Review monitoring and response readiness
                  before historically observed peak hotspot
                  months, alongside current weather and
                  official assessments.
                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-4">

                <h3 className="font-semibold">
                  Regional Prioritization
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Combine predicted hotspot activity with
                  demographic indicators to support
                  verification and mitigation planning.
                </p>

              </div>

            </div>

          </div>

          {/* DATA SOURCES */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <Database
                size={22}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Integrated Data Sources
              </h2>

            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">

              {[
                ['NASA FIRMS', 'Satellite hotspots'],
                ['NASA POWER', 'Climate indicators'],
                ['NOAA', 'ENSO indicators'],
                ['BPS 2025', 'Demographic data'],
                ['GeoBoundaries', 'Administrative geometry'],
              ].map(([name, description]) => (

                <div
                  key={name}
                  className="rounded-lg border border-border bg-background p-4"
                >
                  <h3 className="text-sm font-semibold">
                    {name}
                  </h3>

                  <p className="mt-1 text-xs text-muted">
                    {description}
                  </p>
                </div>

              ))}

            </div>

            <p className="mt-5 text-xs leading-relaxed text-muted">
              Satellite hotspots are thermal detections,
              not confirmed wildfire incidents.
              Historical model scores and demographic
              indicators support research and planning,
              not operational emergency warnings.
            </p>

          </div>

        </div>
      ) : null}
    </>
  );
}