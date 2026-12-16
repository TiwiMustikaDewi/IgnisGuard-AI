import {
  MapContainer,
  GeoJSON,
  ScaleControl,
} from 'react-leaflet';

import { formatNumber } from '../../utils/formatters';

const legend = [
  { label: 'No detections', color: '#334155' },
  { label: '1–10 detections', color: '#FDE68A' },
  { label: '11–50 detections', color: '#FBBF24' },
  { label: '51–100 detections', color: '#F97316' },
  { label: '101–500 detections', color: '#EF4444' },
  { label: 'Above 500 detections', color: '#991B1B' },
  { label: 'Unavailable', color: '#64748B' },
];

function getHotspotColor(value) {
  if (value == null) return '#64748B';
  if (value === 0) return '#334155';
  if (value <= 10) return '#FDE68A';
  if (value <= 50) return '#FBBF24';
  if (value <= 100) return '#F97316';
  if (value <= 500) return '#EF4444';

  return '#991B1B';
}

export default function HotspotMap({
  data,
  year,
  month,
  onSelect,
}) {
  function polygonStyle(feature) {
    return {
      fillColor: getHotspotColor(
        feature.properties.hotspot_count
      ),
      color: '#CBD5E1',
      weight: 0.5,
      opacity: 0.7,
      fillOpacity: 0.8,
    };
  }

  function onEachFeature(feature, layer) {
    const properties = feature.properties;

    const name =
      properties.district_name ||
      properties.shapeName ||
      'Unknown region';

    const popup = document.createElement('div');

    const heading = document.createElement('strong');
    heading.textContent = name;

    popup.appendChild(heading);

    const fields = [
      ['Year', year],
      [
        'Hotspot detections',
        formatNumber(properties.hotspot_count),
      ],
      [
        'High confidence',
        formatNumber(properties.high_confidence_count),
      ],
      [
        'Available months',
        formatNumber(properties.available_months),
      ],
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement('p');

      paragraph.textContent = `${label}: ${value}`;

      popup.appendChild(paragraph);
    });

    layer.bindPopup(popup);

    layer.on({
      mouseover: (event) => {
        event.target.setStyle({
          weight: 2,
          color: '#FFFFFF',
          fillOpacity: 0.95,
        });
      },

      mouseout: (event) => {
        event.target.setStyle(
          polygonStyle(feature)
        );
      },

      click: () => {
        onSelect?.(properties);
      },
    });
  }

  if (!data?.features?.length) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center text-muted">
        No geospatial data available.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">

      <div className="border-b border-border p-5">
        <h2 className="text-lg font-semibold">
          Interactive Hotspot Distribution
        </h2>

        <p className="mt-1 text-xs text-muted">
          Select a geographic feature to explore its
          recorded hotspot activity.
        </p>
      </div>

      <div className="relative z-0 h-[520px]">

        <MapContainer
          center={[-2.5, 118]}
          zoom={5}
          minZoom={4}
          scrollWheelZoom={true}
          style={{
            height: '100%',
            width: '100%',
            backgroundColor: '#0B1120',
          }}
        >
            
          <GeoJSON
            key={`${year}-${month || 'all'}`}
            data={data}
            style={polygonStyle}
            onEachFeature={onEachFeature}
          />

          <ScaleControl position="bottomleft" />

        </MapContainer>

      </div>

      <div className="border-t border-border p-5">

        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">
          Hotspot Detection Count
        </h3>

        <div className="flex flex-wrap gap-x-5 gap-y-3">

          {legend.map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2"
            >
              <span
                className="h-3 w-3 rounded-sm"
                style={{
                  backgroundColor: item.color,
                }}
              />

              <span className="text-xs text-muted">
                {item.label}
              </span>
            </div>
          ))}

        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Colors represent absolute satellite detection
          counts, not official wildfire risk categories.
          Missing archive observations are not treated
          as zero.
        </p>

      </div>

    </div>
  );
}