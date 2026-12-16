import { useState } from 'react';

import {
  Flame,
  MapPin,
  Layers,
  CalendarDays,
  MapPinned,
  Info,
} from 'lucide-react';

import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

import HotspotMap from '../components/maps/HotspotMap';

import useApi from '../hooks/useApi';

import {
  formatNumber,
  formatMonth,
} from '../utils/formatters';

export default function Geospatial() {
  const [year, setYear] = useState(2025);
  const [month, setMonth] = useState('');
  const [selectedDistrict, setSelectedDistrict] =
    useState(null);

  const params = {
    year,
    month: month === '' ? undefined : Number(month),
  };

  const mapRequest = useApi(
    '/api/geospatial/hotspot-map',
    params
  );

  const districtRequest = useApi(
    '/api/geospatial/hotspots',
    params
  );

  const loading =
    mapRequest.loading ||
    districtRequest.loading;

  const error =
    mapRequest.error ||
    districtRequest.error;

  const districts = districtRequest.data || [];

  const availableDistricts = districts.filter(
    (item) => item.hotspot_count != null
  );

  const totalHotspots = availableDistricts.length
    ? availableDistricts.reduce(
        (total, item) =>
          total + Number(item.hotspot_count),
        0
      )
    : null;

  const activeDistricts = availableDistricts.length
    ? availableDistricts.filter(
        (item) => item.hotspot_count > 0
      ).length
    : null;

  const highConfidence = availableDistricts.length
    ? availableDistricts.reduce(
        (total, item) =>
          total + Number(item.high_confidence_count || 0),
        0
      )
    : null;

  const topDistricts = [...availableDistricts]
    .sort(
      (a, b) =>
        b.hotspot_count - a.hotspot_count
    )
    .slice(0, 10);

  const period =
    month === ''
      ? `All available months, ${year}`
      : `${formatMonth(Number(month))} ${year}`;

  function retryAll() {
    mapRequest.refetch();
    districtRequest.refetch();
  }

  return (
    <>
      <PageHeader
        eyebrow="Spatial Intelligence"
        title="Geospatial Hotspot Analysis"
        description="Explore the spatial distribution of satellite hotspot detections across Indonesia using administrative boundaries and historical observations."
      >

        <select
          aria-label="Select year"
          value={year}
          onChange={(event) => {
            setYear(Number(event.target.value));
            setSelectedDistrict(null);
          }}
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

        <select
          aria-label="Select month"
          value={month}
          onChange={(event) => {
            setMonth(event.target.value);
            setSelectedDistrict(null);
          }}
          className="rounded-lg border border-border bg-surface px-4 py-2 text-sm"
        >
          <option value="">All Months</option>

          {Array.from(
            { length: 12 },
            (_, index) => index + 1
          ).map((item) => (
            <option key={item} value={item}>
              {formatMonth(item)}
            </option>
          ))}
        </select>

      </PageHeader>

      {loading ? (
        <LoadingState message="Loading geospatial intelligence..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={retryAll}
        />
      ) : (
        <div className="space-y-6">

          {/* KPI CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Hotspot Detections"
              value={formatNumber(totalHotspots)}
              description={period}
              icon={Flame}
            />

            <StatCard
              title="High Confidence"
              value={formatNumber(highConfidence)}
              description="High-confidence satellite detections"
              icon={MapPinned}
              color="#EF4444"
            />

            <StatCard
              title="Features with Detections"
              value={formatNumber(activeDistricts)}
              description="Geographic features with recorded activity"
              icon={MapPin}
              color="#38BDF8"
            />

            <StatCard
              title="Geospatial Coverage"
              value={formatNumber(
                mapRequest.data?.metadata?.total_features
              )}
              description="GeoBoundaries geographic features"
              icon={Layers}
              color="#A78BFA"
            />

          </div>

          {/* ARCHIVE WARNING */}

          {year === 2018 && (
            <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-4">

              <Info
                size={20}
                className="shrink-0 text-warning"
              />

              <p className="text-sm text-warning">
                The 2018 satellite archive begins in
                April. January to March observations
                are unavailable.
              </p>

            </div>
          )}

          {/* MAP */}

          <HotspotMap
            data={mapRequest.data}
            year={year}
            month={month}
            onSelect={setSelectedDistrict}
          />

          {/* SELECTED DISTRICT */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <MapPin
                size={23}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Selected Region Intelligence
              </h2>

            </div>

            {selectedDistrict ? (
              <>
                <h3 className="mt-5 text-2xl font-bold">
                  {selectedDistrict.district_name ||
                    selectedDistrict.shapeName}
                </h3>

                <p className="mt-1 text-sm text-muted">
                  {period}
                </p>

                <div className="mt-5 grid gap-4 sm:grid-cols-3">

                  {[
                    [
                      'Hotspot Detections',
                      selectedDistrict.hotspot_count,
                    ],
                    [
                      'High Confidence',
                      selectedDistrict.high_confidence_count,
                    ],
                    [
                      'Available Months',
                      selectedDistrict.available_months,
                    ],
                  ].map(([label, value]) => (

                    <div
                      key={label}
                      className="rounded-lg border border-border bg-background p-4"
                    >
                      <p className="text-xs text-muted">
                        {label}
                      </p>

                      <p className="mt-2 text-xl font-bold">
                        {formatNumber(value)}
                      </p>
                    </div>

                  ))}

                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Click a region on the interactive map
                to display its detailed hotspot statistics.
              </p>
            )}

          </div>

          {/* REGIONAL RANKING */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <h2 className="text-lg font-semibold">
              Top 10 Hotspot Regions
            </h2>

            <p className="mt-1 text-xs text-muted">
              Ranked by recorded detections · {period}
            </p>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-left text-sm">

                <thead>
                  <tr className="border-b border-border text-xs text-muted">

                    <th className="px-3 py-3">
                      Rank
                    </th>

                    <th className="px-3 py-3">
                      Region
                    </th>

                    <th className="px-3 py-3 text-right">
                      Hotspots
                    </th>

                    <th className="px-3 py-3 text-right">
                      High Confidence
                    </th>

                    <th className="px-3 py-3 text-right">
                      Available Months
                    </th>

                  </tr>
                </thead>

                <tbody>

                  {topDistricts.map((item, index) => (
                    <tr
                      key={item.district_id}
                      className="border-b border-border/60 hover:bg-background/50"
                    >

                      <td className="px-3 py-4 text-muted">
                        {index + 1}
                      </td>

                      <td className="px-3 py-4 font-medium">
                        {item.district_name}
                      </td>

                      <td className="px-3 py-4 text-right font-semibold text-primary">
                        {formatNumber(item.hotspot_count)}
                      </td>

                      <td className="px-3 py-4 text-right">
                        {formatNumber(
                          item.high_confidence_count
                        )}
                      </td>

                      <td className="px-3 py-4 text-right text-muted">
                        {formatNumber(
                          item.available_months
                        )}
                      </td>

                    </tr>
                  ))}

                  {topDistricts.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-muted"
                      >
                        No observations available
                        for this period.
                      </td>
                    </tr>
                  )}

                </tbody>

              </table>

            </div>

          </div>

          {/* DATA INTERPRETATION */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <CalendarDays
                size={22}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Spatial Analysis Insight
              </h2>

            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted">
              {topDistricts.length > 0
                ? `${topDistricts[0].district_name} recorded the highest hotspot count during ${period}, with ${formatNumber(topDistricts[0].hotspot_count)} satellite detections. These observations can support regional monitoring and further verification.`
                : 'Spatial hotspot observations are unavailable for the selected period.'}
            </p>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              Sources: NASA FIRMS VIIRS NOAA-20 and
              GeoBoundaries. Hotspot detections are
              not confirmed wildfire incidents.
              Absolute detection counts are influenced
              by geographic area and satellite
              observation conditions.
            </p>

          </div>

        </div>
      )}

    </>
  );
}