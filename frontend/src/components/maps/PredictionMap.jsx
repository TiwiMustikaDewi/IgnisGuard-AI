import {
  MapContainer,
  GeoJSON,
  ScaleControl,
} from 'react-leaflet';

import {
  formatNumber,
  formatPercent,
} from '../../utils/formatters';

const COLORS = {
  Low: '#22C55E',
  Moderate: '#EAB308',
  High: '#EF4444',
  Unavailable: '#64748B',
};

export default function PredictionMap({
  data,
  month,
  onSelect,
}) {
  function polygonStyle(feature) {
    return {
      fillColor:
        COLORS[feature.properties.predicted_label] ||
        COLORS.Unavailable,
      color: '#CBD5E1',
      weight: 0.5,
      opacity: 0.7,
      fillOpacity: 0.8,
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
      ['Predicted activity', p.predicted_label],
      ['Actual activity', p.actual_label],
      ['High class score', formatPercent(p.probability_high)],
      ['Actual hotspots', formatNumber(p.actual_hotspot_count)],
      ['Prediction origin', p.prediction_origin],
    ];

    fields.forEach(([label, value]) => {
      const paragraph = document.createElement('p');

      paragraph.textContent =
        `${label}: ${value ?? 'Unavailable'}`;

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
        onSelect?.(p);
      },
    });
  }

  if (!data?.features?.length) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center text-muted">
        Prediction map unavailable.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">

      <div className="border-b border-border p-5">

        <h2 className="text-lg font-semibold">
          Predicted Hotspot Activity Map
        </h2>

        <p className="mt-1 text-xs text-muted">
          XGBoost historical predictions · 2025
        </p>

      </div>

      <div className="relative z-0 h-[520px]">

        <MapContainer
          center={[-2.5, 118]}
          zoom={4}
          minZoom={4}
          scrollWheelZoom={true}
          preferCanvas={true}
          style={{
            height: '100%',
            width: '100%',
            backgroundColor: '#0B1120',
          }}
        >

          <GeoJSON
            key={month}
            data={data}
            style={polygonStyle}
            onEachFeature={onEachFeature}
          />

          <ScaleControl position="bottomleft" />

        </MapContainer>

      </div>

      <div className="border-t border-border p-5">

        <div className="flex flex-wrap gap-6">

          {Object.entries(COLORS).map(
            ([label, color]) => (
              <div
                key={label}
                className="flex items-center gap-2"
              >

                <span
                  className="h-3 w-3 rounded-sm"
                  style={{ backgroundColor: color }}
                />

                <span className="text-xs text-muted">
                  {label}
                </span>

              </div>
            )
          )}

        </div>

        <p className="mt-4 text-xs text-muted">
          Predicted hotspot activity categories are
          research-based classifications, not official
          wildfire emergency warnings.
        </p>

      </div>

    </div>
  );
}