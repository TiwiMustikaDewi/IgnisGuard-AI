import { useState } from 'react';

import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Siren,
  Users,
  MapPin,
  Info,
  ClipboardList,
  Download,
} from 'lucide-react';

import {
  MapContainer,
  GeoJSON,
  ScaleControl,
} from 'react-leaflet';

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';

import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

import useApi from '../hooks/useApi';

import {
  formatNumber,
  formatPercent,
  formatMonth,
  formatCompact,
} from '../utils/formatters';

const COLORS = {
  Low: '#22C55E',
  Moderate: '#EAB308',
  High: '#F97316',
  Critical: '#EF4444',
  Unavailable: '#64748B',
};

const PRIORITIES = [
  'Critical',
  'High',
  'Moderate',
  'Low',
  'Unavailable',
];

const TOOLTIP = {
  backgroundColor: '#172033',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#FFFFFF',
};

function PriorityLabel({ value }) {
  return (
    <span
      className="inline-flex rounded-md px-3 py-1 text-xs font-semibold"
      style={{
        color: COLORS[value] || COLORS.Unavailable,
        backgroundColor: `${COLORS[value] || COLORS.Unavailable}20`,
      }}
    >
      {value || 'Unavailable'}
    </span>
  );
}

function MitigationMap({
  data,
  month,
  priority,
  onSelect,
}) {
  if (!data?.features?.length) {
    return (
      <p className="p-6 text-muted">
        Mitigation map unavailable.
      </p>
    );
  }

  function polygonStyle(feature) {
    const value =
      feature.properties.mitigation_priority;

    const visible =
      priority === 'All' || value === priority;

    return {
      fillColor:
        COLORS[value] || COLORS.Unavailable,
      color: '#CBD5E1',
      weight: 0.5,
      opacity: visible ? 0.7 : 0.2,
      fillOpacity: visible ? 0.85 : 0.08,
    };
  }

  function onEachFeature(feature, layer) {
    const p = feature.properties;

    const popup = document.createElement('div');

    const heading = document.createElement('strong');

    heading.textContent =
      p.district_name || p.shapeName;

    popup.appendChild(heading);

    const fields = [
      ['Province', p.province_name],
      ['Predicted activity', p.predicted_label],
      ['Demographic class', p.demographic_class],
      ['Mitigation priority', p.mitigation_priority],
      [
        'Vulnerable population',
        p.vulnerable_population == null
          ? 'Unavailable'
          : formatNumber(p.vulnerable_population),
      ],
      ['Recommended action', p.recommended_action],
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement('p');

      paragraph.textContent =
        `${label}: ${value ?? 'Unavailable'}`;

      popup.appendChild(paragraph);
    });

    layer.bindPopup(popup);

    layer.on({
      click: () => onSelect(p),

      mouseover: (event) => {
        event.target.setStyle({
          weight: 2,
          color: '#FFFFFF',
        });
      },

      mouseout: (event) => {
        event.target.setStyle(
          polygonStyle(feature)
        );
      },
    });
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">

      <div className="border-b border-border p-5">

        <h2 className="text-lg font-semibold">
          National Mitigation Priority Map
        </h2>

        <p className="mt-1 text-xs text-muted">
          {formatMonth(month)} 2025 ·
          Historical decision-support analysis
        </p>

      </div>

      <div className="relative z-0 h-[520px]">

        <MapContainer
          center={[-2.5, 118]}
          zoom={4}
          minZoom={4}
          preferCanvas={true}
          style={{
            height: '100%',
            width: '100%',
            backgroundColor: '#0B1120',
          }}
        >

          <GeoJSON
            key={`${month}-${priority}`}
            data={data}
            style={polygonStyle}
            onEachFeature={onEachFeature}
          />

          <ScaleControl position="bottomleft" />

        </MapContainer>

      </div>

      <div className="flex flex-wrap gap-5 p-5">

        {PRIORITIES.map((item) => (

          <div
            key={item}
            className="flex items-center gap-2"
          >

            <span
              className="h-3 w-3 rounded-sm"
              style={{
                backgroundColor: COLORS[item],
              }}
            />

            <span className="text-xs text-muted">
              {item}
            </span>

          </div>

        ))}

      </div>

    </div>
  );
}

export default function Mitigation() {
  const [month, setMonth] = useState(9);

  const [priority, setPriority] = useState('All');

  const [selectedDistrict, setSelectedDistrict] =
    useState(null);

  const summary = useApi(
    '/api/mitigation/summary',
    { month }
  );

  const distribution = useApi(
    '/api/mitigation/distribution',
    { month }
  );

  const map = useApi(
    '/api/mitigation/map',
    { month }
  );

  const districts = useApi(
    '/api/mitigation/districts',
    {
      month,
      priority:
        priority === 'All'
          ? undefined
          : priority,
      limit: 50,
    }
  );

  const recommendations = useApi(
    '/api/mitigation/recommendations'
  );

  const methodology = useApi(
    '/api/mitigation/methodology'
  );

  const requests = [
    summary,
    distribution,
    map,
    districts,
    recommendations,
    methodology,
  ];

  const loading = requests.some(
    (item) => item.loading
  );

  const error = requests.find(
    (item) => item.error
  )?.error;

  const data = summary.data;

  const distributionData =
    distribution.data || [];

  const matrix =
    methodology.data?.priority_matrix || [];

  const thresholds =
    methodology.data?.demographic_thresholds;

  function exportCSV() {
    const rows = districts.data || [];

    if (!rows.length) return;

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
    ];

    const escape = (value) => {
      let text = String(value ?? '');

      if (/^[=+\-@\t\r]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replaceAll('"', '""')}"`;
    };

    const csv = [
      columns.join(','),
      ...rows.map((row) =>
        columns.map(
          (column) => escape(row[column])
        ).join(',')
      ),
    ].join('\n');

    const blob = new Blob(
      ['\uFEFF', csv],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
      `ignisguard_mitigation_2025_${month}_${priority}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Decision Support Intelligence"
        title="Mitigation Command Center"
        description="Transform predicted hotspot activity and demographic indicators into structured mitigation priorities."
      >

        <div className="flex flex-wrap gap-3">

          <select
            value={month}
            onChange={(event) => {
              setMonth(Number(event.target.value));
              setSelectedDistrict(null);
            }}
            className="rounded-lg border border-border bg-surface px-4 py-2 text-sm"
          >

            {Array.from(
              { length: 12 },
              (_, index) => index + 1
            ).map((item) => (

              <option key={item} value={item}>
                {formatMonth(item)} 2025
              </option>

            ))}

          </select>

          <select
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              setSelectedDistrict(null);
            }}
            className="rounded-lg border border-border bg-surface px-4 py-2 text-sm"
          >

            <option value="All">
              All Priorities
            </option>

            {PRIORITIES.map((item) => (

              <option key={item} value={item}>
                {item}
              </option>

            ))}

          </select>

        </div>

      </PageHeader>

      {loading ? (

        <LoadingState message="Loading mitigation intelligence..." />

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

          {/* HISTORICAL NOTICE */}

          <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">

            <Info
              size={21}
              className="shrink-0 text-primary"
            />

            <div>

              <p className="font-semibold text-primary">
                Research Decision-Support Mode
              </p>

              <p className="mt-1 text-xs leading-relaxed text-muted">
                Mitigation priorities are generated
                using historical predictions and
                demographic indicators. They do not
                represent official emergency declarations.
              </p>

            </div>

          </div>

          {/* KPI CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Critical Priority"
              value={formatNumber(data.critical_priority)}
              description="Geographic features"
              icon={Siren}
              color="#EF4444"
            />

            <StatCard
              title="High Priority"
              value={formatNumber(data.high_priority)}
              description="Priority verification"
              icon={ShieldAlert}
              color="#F97316"
            />

            <StatCard
              title="Moderate Priority"
              value={formatNumber(data.moderate_priority)}
              description="Enhanced preparedness"
              icon={AlertTriangle}
              color="#EAB308"
            />

            <StatCard
              title="Low Priority"
              value={formatNumber(data.low_priority)}
              description="Routine monitoring"
              icon={ShieldCheck}
              color="#22C55E"
            />

          </div>

          {/* MAP */}

          <MitigationMap
            data={map.data}
            month={month}
            priority={priority}
            onSelect={setSelectedDistrict}
          />

          {/* POPULATION AND DISTRIBUTION */}

          <div className="grid gap-6 xl:grid-cols-2">

            <div className="rounded-xl border border-border bg-surface p-6">

              <h2 className="text-lg font-semibold">
                Mitigation Priority Distribution
              </h2>

              <div className="h-[300px]">

                <ResponsiveContainer width="100%" height="100%">

                  <PieChart>

                    <Pie
                      data={distributionData}
                      dataKey="district_count"
                      nameKey="priority"
                      innerRadius={70}
                      outerRadius={110}
                      paddingAngle={3}
                      stroke="none"
                    >

                      {distributionData.map((item) => (

                        <Cell
                          key={item.priority}
                          fill={
                            COLORS[item.priority] ||
                            COLORS.Unavailable
                          }
                        />

                      ))}

                    </Pie>

                    <Tooltip
                      contentStyle={TOOLTIP}
                    />

                    <Legend />

                  </PieChart>

                </ResponsiveContainer>

              </div>

              {distributionData.map((item) => (

                <div
                  key={item.priority}
                  className="flex items-center justify-between border-b border-border/50 py-3"
                >

                  <PriorityLabel
                    value={item.priority}
                  />

                  <span className="font-semibold">
                    {formatNumber(item.district_count)}
                  </span>

                </div>

              ))}

            </div>

            <div className="rounded-xl border border-border bg-surface p-6">

              <div className="flex items-center gap-3">

                <Users
                  size={24}
                  className="text-primary"
                />

                <h2 className="text-lg font-semibold">
                  Population-Aware Mitigation
                </h2>

              </div>

              <div className="mt-5 space-y-4">

                {[
                  [
                    'Population in Critical Regions',
                    data.critical_population,
                    '#EF4444',
                  ],
                  [
                    'Vulnerable Population in Critical Regions',
                    data.critical_vulnerable_population,
                    '#EF4444',
                  ],
                  [
                    'Population in High and Critical Regions',
                    data.priority_population,
                    '#F97316',
                  ],
                  [
                    'Vulnerable Population in High and Critical Regions',
                    data.priority_vulnerable_population,
                    '#F97316',
                  ],
                ].map(([label, value, color]) => (

                  <div
                    key={label}
                    className="rounded-lg border border-border bg-background p-4"
                  >

                    <p className="text-xs text-muted">
                      {label}
                    </p>

                    <p
                      className="mt-2 text-2xl font-bold"
                      style={{ color }}
                    >
                      {formatCompact(value)}
                    </p>

                    <p className="mt-1 text-xs text-muted">
                      {formatNumber(value)} residents
                    </p>

                  </div>

                ))}

              </div>

              <p className="mt-4 text-xs leading-relaxed text-muted">
                Population counts are geographic
                demographic proxies, not confirmed
                affected or smoke-exposed populations.
              </p>

            </div>

          </div>

          {/* SELECTED DISTRICT */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <MapPin
                size={23}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Regional Mitigation Intelligence
              </h2>

            </div>

            {selectedDistrict ? (

              <>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

                  <div>

                    <h3 className="text-2xl font-bold">
                      {selectedDistrict.district_name ||
                        selectedDistrict.shapeName}
                    </h3>

                    <p className="mt-1 text-sm text-muted">
                      {selectedDistrict.province_name ||
                        'Population data unavailable'}
                    </p>

                  </div>

                  <PriorityLabel
                    value={selectedDistrict.mitigation_priority}
                  />

                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

                  {[
                    [
                      'Predicted Activity',
                      selectedDistrict.predicted_label,
                    ],
                    [
                      'High Class Score',
                      selectedDistrict.probability_high == null
                        ? 'N/A'
                        : formatPercent(
                            selectedDistrict.probability_high
                          ),
                    ],
                    [
                      'Demographic Class',
                      selectedDistrict.demographic_class,
                    ],
                    [
                      'Vulnerable Population',
                      selectedDistrict.vulnerable_population == null
                        ? 'Unavailable'
                        : formatNumber(
                            selectedDistrict.vulnerable_population
                          ),
                    ],
                  ].map(([label, value]) => (

                    <div
                      key={label}
                      className="rounded-lg border border-border bg-background p-4"
                    >

                      <p className="text-xs text-muted">
                        {label}
                      </p>

                      <p className="mt-2 text-xl font-semibold">
                        {value ?? 'Unavailable'}
                      </p>

                    </div>

                  ))}

                </div>

                <div className="mt-5 rounded-lg border border-primary/30 bg-primary/5 p-5">

                  <p className="text-xs text-muted">
                    Recommended Action
                  </p>

                  <h3 className="mt-2 text-xl font-semibold text-primary">
                    {selectedDistrict.recommended_action}
                  </h3>

                  <p className="mt-2 text-sm text-muted">
                    Urgency: {selectedDistrict.urgency}
                  </p>

                  <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">

                    {(selectedDistrict.recommendations || []).map(
                      (item, index) => (

                        <li key={index}>
                          {item}
                        </li>

                      )
                    )}

                  </ul>

                </div>

              </>

            ) : (

              <p className="mt-5 text-sm text-muted">
                Select a region on the map or click
                a district in the priority table to
                inspect its mitigation recommendations.
              </p>

            )}

          </div>

          {/* PRIORITY TABLE */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div>

                <h2 className="text-lg font-semibold">
                  Regional Priority Ranking
                </h2>

                <p className="mt-1 text-xs text-muted">
                  Top 50 matching geographic features
                </p>

              </div>

              <button
                onClick={exportCSV}
                disabled={!districts.data?.length}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
              >

                <Download size={17} />

                Export CSV

              </button>

            </div>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-left text-sm">

                <thead>

                  <tr className="border-b border-border text-xs text-muted">

                    {[
                      'Rank',
                      'District',
                      'Province',
                      'Activity',
                      'Vulnerable Population',
                      'Priority',
                      'Recommended Action',
                    ].map((label) => (

                      <th
                        key={label}
                        className="p-3"
                      >
                        {label}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {(districts.data || []).map(
                    (item, index) => (

                      <tr
                        key={item.district_id}
                        className="cursor-pointer border-b border-border/60 hover:bg-background/60"
                        onClick={() =>
                          setSelectedDistrict(item)
                        }
                      >

                        <td className="p-3 text-muted">
                          {index + 1}
                        </td>

                        <td className="p-3">

                          <button
                            className="text-left font-semibold hover:text-primary"
                            onClick={() =>
                              setSelectedDistrict(item)
                            }
                          >
                            {item.district_name}
                          </button>

                        </td>

                        <td className="p-3 text-muted">
                          {item.province_name || 'N/A'}
                        </td>

                        <td className="p-3">
                          {item.predicted_label}
                        </td>

                        <td className="p-3">
                          {item.vulnerable_population == null
                            ? 'Unavailable'
                            : formatNumber(
                                item.vulnerable_population
                              )}
                        </td>

                        <td className="p-3">

                          <PriorityLabel
                            value={item.mitigation_priority}
                          />

                        </td>

                        <td className="p-3 text-xs text-muted">
                          {item.recommended_action}
                        </td>

                      </tr>

                    )
                  )}

                  {!districts.data?.length && (

                    <tr>

                      <td
                        colSpan={7}
                        className="p-8 text-center text-muted"
                      >
                        No matching regions.
                      </td>

                    </tr>

                  )}

                </tbody>

              </table>

            </div>

          </div>

          {/* DECISION MATRIX */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <h2 className="text-lg font-semibold">
              Mitigation Decision Matrix
            </h2>

            <p className="mt-1 text-xs text-muted">
              Predicted hotspot activity ×
              Demographic vulnerability indicator
            </p>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full border-separate border-spacing-2 text-center">

                <thead>

                  <tr>

                    <th className="p-3 text-xs text-muted">
                      Activity / Demographic
                    </th>

                    {['Low', 'Moderate', 'High'].map(
                      (item) => (

                        <th
                          key={item}
                          className="p-3 text-xs text-muted"
                        >
                          {item}
                        </th>

                      )
                    )}

                  </tr>

                </thead>

                <tbody>

                  {['High', 'Moderate', 'Low'].map(
                    (activity) => (

                      <tr key={activity}>

                        <th className="p-3 text-sm">
                          {activity}
                        </th>

                        {['Low', 'Moderate', 'High'].map(
                          (demographic) => {

                            const result = matrix.find(
                              (item) =>
                                item.predicted_activity === activity &&
                                item.demographic_class === demographic
                            )?.mitigation_priority;

                            return (

                              <td
                                key={demographic}
                                className="h-16 rounded-lg font-semibold"
                                style={{
                                  backgroundColor:
                                    `${COLORS[result] || COLORS.Unavailable}25`,
                                  color:
                                    COLORS[result] ||
                                    COLORS.Unavailable,
                                }}
                              >
                                {result || 'N/A'}
                              </td>

                            );

                          }
                        )}

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

            {thresholds && (

              <div className="mt-5 rounded-lg border border-border bg-background p-4">

                <p className="text-sm font-semibold">
                  Demographic Classification Thresholds
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">

                  <div>

                    <p className="text-xs text-success">
                      Low
                    </p>

                    <p className="mt-1 font-semibold">
                      ≤ {formatNumber(thresholds.low_threshold)}
                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-warning">
                      Moderate
                    </p>

                    <p className="mt-1 font-semibold">
                      Above {formatNumber(thresholds.low_threshold)}
                      {' to '}
                      {formatNumber(thresholds.high_threshold)}
                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-danger">
                      High
                    </p>

                    <p className="mt-1 font-semibold">
                      Above {formatNumber(thresholds.high_threshold)}
                    </p>

                  </div>

                </div>

                <p className="mt-4 text-xs text-muted">
                  Thresholds are based on national
                  tertiles of vulnerable population
                  counts across matched districts.
                </p>

              </div>

            )}

          </div>

          {/* RECOMMENDATION PLAYBOOK */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <ClipboardList
                size={24}
                className="text-primary"
              />

              <h2 className="text-lg font-semibold">
                Mitigation Action Playbook
              </h2>

            </div>

            <div className="mt-5 grid gap-4 xl:grid-cols-2">

              {(recommendations.data || []).map(
                (item) => (

                  <div
                    key={item.priority}
                    className="rounded-lg border border-border bg-background p-5"
                  >

                    <PriorityLabel
                      value={item.priority}
                    />

                    <h3 className="mt-3 font-semibold">
                      {item.action}
                    </h3>

                    <p className="mt-1 text-xs text-muted">
                      Urgency: {item.urgency}
                    </p>

                    <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">

                      {(item.recommendations || []).map(
                        (recommendation, index) => (

                          <li key={index}>
                            {recommendation}
                          </li>

                        )
                      )}

                    </ul>

                  </div>

                )
              )}

            </div>

          </div>

          {/* DATA COVERAGE */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <h2 className="text-lg font-semibold">
              Mitigation Data Coverage
            </h2>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">

              {[
                [
                  'Total Geographic Features',
                  data.total_features,
                ],
                [
                  'Matched Population Districts',
                  data.matched_districts,
                ],
                [
                  'Unavailable Priority',
                  data.unavailable_priority,
                ],
              ].map(([label, value]) => (

                <div
                  key={label}
                  className="rounded-lg border border-border bg-background p-4"
                >

                  <p className="text-xs text-muted">
                    {label}
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {formatNumber(value)}
                  </p>

                </div>

              ))}

            </div>

          </div>

          {/* LIMITATIONS */}

          <div className="rounded-xl border border-warning/30 bg-surface p-6">

            <div className="flex items-center gap-3">

              <Info
                size={23}
                className="text-warning"
              />

              <h2 className="text-lg font-semibold">
                Decision-Support Limitations
              </h2>

            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted">

              <p>
                Mitigation priorities combine predicted
                hotspot activity and absolute vulnerable
                population counts using a heuristic
                decision matrix.
              </p>

              <p>
                The framework has not been validated
                as an official wildfire risk assessment
                by disaster management authorities.
              </p>

              <p>
                Recommendations require verification
                using current field conditions,
                official alerts, and local resources.
              </p>

              <p>
                Missing population data is treated
                as unavailable, not zero population
                or low mitigation priority.
              </p>

            </div>

          </div>

        </div>

      ) : null}

    </>
  );
}