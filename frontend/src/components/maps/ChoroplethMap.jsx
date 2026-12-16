import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  MapContainer,
  GeoJSON,
  Marker,
  ScaleControl,
  Tooltip as LeafletTooltip,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import { RotateCcw, Sparkles, X } from 'lucide-react'
import Tilt3DCard from '../ui/Tilt3DCard'

const FIRE_ICON_CACHE = {}

function getFireDivIcon(sizePx, severe) {
  const key = `${sizePx}-${severe ? 'sev' : 'mod'}`
  if (FIRE_ICON_CACHE[key]) return FIRE_ICON_CACHE[key]
  const colorOuter = severe ? '#DC2626' : '#EA580C'
  const colorInner = severe ? '#FBBF24' : '#FDE047'
  const delay = ((sizePx * 13) % 7) * 0.2
  const html = `
    <div class="fire-marker-wrap" style="width:${sizePx}px;height:${sizePx}px;">
      <span class="fire-marker-ring" style="animation-delay:${delay}s;"></span>
      <svg class="fire-marker-core" style="animation-delay:${delay}s;" width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12.5 2C12.5 2 18.5 6.8 18.5 13C18.5 17.4183 15.366 21 11.5 21C7.63401 21 4.5 17.4183 4.5 13C4.5 9.8 6.4 7 8.4 5.2C8.4 7.3 9.7 8.4 10.6 8.4C10.1 6.3 10.8 3.9 12.5 2Z" fill="${colorOuter}" stroke="#FFFFFF" stroke-width="1.2"/>
        <path d="M11.6 10.5C11.6 10.5 14.8 13.1 14.8 16.2C14.8 18.2987 13.3225 20 11.5 20C9.67746 20 8.2 18.2987 8.2 16.2C8.2 14.7 9 13.3 10.1 12.5C10.1 13.6 10.7 14.1 11.2 14.1C11 12.9 11.1 11.5 11.6 10.5Z" fill="${colorInner}"/>
      </svg>
    </div>
  `
  const icon = L.divIcon({
    className: '',
    html,
    iconSize: [sizePx, sizePx],
    iconAnchor: [sizePx / 2, sizePx / 2],
  })
  FIRE_ICON_CACHE[key] = icon
  return icon
}

const SELECTED_BEACON_ICON = L.divIcon({
  className: '',
  html: `
    <div class="selected-beacon-wrap" style="width:40px;height:40px;">
      <span class="selected-beacon-ring"></span>
      <span class="selected-beacon-ring selected-beacon-ring-delayed"></span>
      <span class="selected-beacon-pin"></span>
    </div>
  `,
  iconSize: [40, 40],
  iconAnchor: [20, 20],
})

const INDONESIA_CENTER = [-2.5, 118]
const INDONESIA_ZOOM = 5

function MapResetControl({ triggerReset }) {
  const map = useMap()

  useEffect(() => {
    if (triggerReset > 0) {
      map.closePopup()
      map.flyTo(INDONESIA_CENTER, INDONESIA_ZOOM, { duration: 0.75 })
    }
  }, [map, triggerReset])

  return null
}

function MapFlyToDistrict({ selectedDistrictMeta, selectedFeature }) {
  const map = useMap()

  useEffect(() => {
    if (selectedFeature) {
      try {
        const tempLayer = L.geoJSON(selectedFeature)
        const bounds = tempLayer.getBounds()
        if (bounds.isValid()) {
          map.flyToBounds(bounds.pad(0.85), {
            maxZoom: 8,
            duration: 0.75,
          })
          return
        }
      } catch {
        // Fallback ke koordinat titik tengah
      }
    }

    if (
      selectedDistrictMeta?.latitude != null &&
      selectedDistrictMeta?.longitude != null
    ) {
      const currentZoom = map.getZoom()
      map.flyTo(
        [selectedDistrictMeta.latitude, selectedDistrictMeta.longitude],
        Math.max(currentZoom, 7),
        { duration: 0.75 },
      )
    }
  }, [
    map,
    selectedFeature,
    selectedDistrictMeta?.district_id,
    selectedDistrictMeta?.latitude,
    selectedDistrictMeta?.longitude,
  ])

  return null
}

/**
 * Merender lapisan SVG 3D khusus untuk petak peta (polygon) terpilih & di-hover:
 * - Dinding bayangan ekstrusi 3D di bawah
 * - Lempeng wilayah terangkat 3D dengan pendar cahaya di atas
 * - Beacon radar 3D berdenyut di titik pusat wilayah
 */
function SelectedFeature3DLayer({
  selectedFeature,
  hoveredFeature,
  getFeatureStyle,
}) {
  const map = useMap()
  const extrudeRendererRef = useRef(null)
  const topRendererRef = useRef(null)
  const hoverRendererRef = useRef(null)

  useEffect(() => {
    if (!map.getPane('selected-3d-extrude')) {
      const extrudePane = map.createPane('selected-3d-extrude')
      extrudePane.style.zIndex = '455'
      extrudePane.style.pointerEvents = 'none'
    }
    if (!map.getPane('selected-3d-top')) {
      const topPane = map.createPane('selected-3d-top')
      topPane.style.zIndex = '465'
      topPane.style.pointerEvents = 'none'
    }
    if (!map.getPane('hover-3d')) {
      const hoverPane = map.createPane('hover-3d')
      hoverPane.style.zIndex = '450'
      hoverPane.style.pointerEvents = 'none'
    }

    if (!extrudeRendererRef.current) {
      extrudeRendererRef.current = L.svg({ pane: 'selected-3d-extrude', padding: 0.5 })
    }
    if (!topRendererRef.current) {
      topRendererRef.current = L.svg({ pane: 'selected-3d-top', padding: 0.5 })
    }
    if (!hoverRendererRef.current) {
      hoverRendererRef.current = L.svg({ pane: 'hover-3d', padding: 0.5 })
    }
  }, [map])

  // Efek 3D Hover ringan
  useEffect(() => {
    if (!hoveredFeature || !hoverRendererRef.current) return undefined
    const selectedId = String(
      selectedFeature?.properties?.district_id ??
        selectedFeature?.properties?.shapeID ??
        '',
    )
    const hoveredId = String(
      hoveredFeature?.properties?.district_id ??
        hoveredFeature?.properties?.shapeID ??
        '',
    )
    if (selectedId && selectedId === hoveredId) return undefined

    const base = getFeatureStyle(hoveredFeature)
    const hoverLayer = L.geoJSON(hoveredFeature, {
      pane: 'hover-3d',
      renderer: hoverRendererRef.current,
      interactive: false,
      style: {
        fillColor: base.fillColor || '#FB923C',
        fillOpacity: 0.96,
        color: '#FDBA74',
        weight: 2,
        opacity: 1,
        className: 'polygon-3d-hover',
      },
    }).addTo(map)

    return () => {
      map.removeLayer(hoverLayer)
    }
  }, [map, hoveredFeature, selectedFeature, getFeatureStyle])

  // Efek 3D Extrusion + Lifted Tile + Radar Beacon pada wilayah terpilih
  useEffect(() => {
    if (!selectedFeature || !extrudeRendererRef.current || !topRendererRef.current) {
      return undefined
    }

    const base = getFeatureStyle(selectedFeature)
    const fill =
      base.fillColor && base.fillColor !== '#1D2434' && base.fillColor !== '#E2E8F0'
        ? base.fillColor
        : '#F97316'

    const wallLayer = L.geoJSON(selectedFeature, {
      pane: 'selected-3d-extrude',
      renderer: extrudeRendererRef.current,
      interactive: false,
      style: {
        fillColor: '#04060A',
        fillOpacity: 0.92,
        color: '#9A3412',
        weight: 3.5,
        opacity: 0.92,
        className: 'polygon-3d-wall',
      },
    }).addTo(map)

    const topLayer = L.geoJSON(selectedFeature, {
      pane: 'selected-3d-top',
      renderer: topRendererRef.current,
      interactive: false,
      style: {
        fillColor: fill,
        fillOpacity: 0.98,
        color: '#FFEDD5',
        weight: 2.4,
        opacity: 1,
        className: 'polygon-3d-lifted',
      },
    }).addTo(map)

    let beaconMarker = null
    const props = selectedFeature.properties || {}
    let centerLatLng = null
    if (props.latitude != null && props.longitude != null) {
      centerLatLng = L.latLng(props.latitude, props.longitude)
    } else {
      const b = topLayer.getBounds()
      if (b.isValid()) centerLatLng = b.getCenter()
    }

    if (centerLatLng) {
      beaconMarker = L.marker(centerLatLng, {
        icon: SELECTED_BEACON_ICON,
        interactive: false,
        keyboard: false,
      }).addTo(map)
    }

    return () => {
      map.removeLayer(wallLayer)
      map.removeLayer(topLayer)
      if (beaconMarker) map.removeLayer(beaconMarker)
    }
  }, [map, selectedFeature, getFeatureStyle])

  return null
}

function buildPopupElement(title, fields) {
  const card = document.createElement('div')
  card.className = 'popup-3d-card'

  const provinceEntry = fields.find(([label]) => label.toLowerCase() === 'provinsi')
  const metricEntries = fields.filter(([label]) => label.toLowerCase() !== 'provinsi')

  const header = document.createElement('div')
  header.className = 'popup-3d-header'

  const eyebrow = document.createElement('span')
  eyebrow.className = 'popup-3d-eyebrow'
  const dot = document.createElement('span')
  dot.className = 'popup-3d-dot'
  eyebrow.appendChild(dot)
  const provSpan = document.createElement('span')
  provSpan.textContent = provinceEntry?.[1] || 'Wilayah Nusantara'
  eyebrow.appendChild(provSpan)
  header.appendChild(eyebrow)

  const heading = document.createElement('strong')
  heading.className = 'popup-3d-title'
  heading.textContent = title || 'Wilayah Tidak Diketahui'
  header.appendChild(heading)

  card.appendChild(header)

  const grid = document.createElement('div')
  grid.className = 'popup-3d-grid'

  metricEntries.forEach(([label, value], idx) => {
    const cell = document.createElement('div')
    const valStr = String(value ?? 'Tidak Tersedia')
    const isLong = valStr.length > 18 || label.length > 18
    const isPrimary =
      idx === 1 ||
      label.toLowerCase().includes('titik panas') ||
      label.toLowerCase().includes('prediksi') ||
      label.toLowerCase().includes('prioritas')

    cell.className = `popup-3d-cell${isLong ? ' popup-3d-cell-wide' : ''}${isPrimary ? ' popup-3d-cell-featured' : ''}`

    const lbl = document.createElement('span')
    lbl.className = 'popup-3d-label'
    lbl.textContent = label

    const val = document.createElement('span')
    val.className = 'popup-3d-val'
    val.textContent = valStr

    cell.appendChild(lbl)
    cell.appendChild(val)
    grid.appendChild(cell)
  })

  card.appendChild(grid)
  return card
}

const ChoroplethMap = memo(function ChoroplethMap({
  title,
  subtitle,
  data,
  dataKey,
  getFeatureStyle,
  getPopupFields,
  legend = [],
  legendTitle,
  footnote,
  emptyMessage = 'Data geospasial tidak tersedia.',
  selectedDistrictId,
  selectedDistrictMeta,
  onSelect,
  isRefreshing = false,
  heightClass = 'h-[340px] sm:h-[440px] lg:h-[540px]',
  toolbar = null,
  fireMarkers = [],
  compact = false,
}) {
  const geoJsonRef = useRef(null)
  const [resetSeq, setResetSeq] = useState(0)
  const [hoveredFeature, setHoveredFeature] = useState(null)

  const normalizedMarkers = useMemo(
    () =>
      (fireMarkers || []).filter(
        (m) => m && m.latitude != null && m.longitude != null,
      ),
    [fireMarkers],
  )

  const selectedFeature = useMemo(() => {
    if (!selectedDistrictId || !data?.features?.length) return null
    return (
      data.features.find((f) => {
        const fid = String(
          f?.properties?.district_id ?? f?.properties?.shapeID ?? '',
        )
        return fid === String(selectedDistrictId)
      }) || null
    )
  }, [data, selectedDistrictId])

  const selectedHudFields = useMemo(() => {
    if (!selectedFeature?.properties) return []
    return getPopupFields(selectedFeature.properties).slice(0, 4)
  }, [selectedFeature, getPopupFields])

  const computeStyle = useCallback(
    (feature) => {
      const base = getFeatureStyle(feature)
      if (!selectedDistrictId) return base

      const fid = String(
        feature?.properties?.district_id ?? feature?.properties?.shapeID ?? '',
      )
      const isSelected = fid === String(selectedDistrictId)
      if (isSelected) {
        // Petak asli di bawah diredupkan karena petak 3D terangkat dirender di pane SVG atas
        return {
          ...base,
          fillColor: '#0F172A',
          fillOpacity: 0.18,
          color: '#0F172A',
          weight: 1,
          opacity: 0.3,
        }
      }

      // Redupkan halus wilayah lain agar petak 3D yang dipilih makin menonjol
      return {
        ...base,
        fillOpacity: Math.max(0.12, (base.fillOpacity ?? 0.85) * 0.72),
        opacity: Math.max(0.15, (base.opacity ?? 0.75) * 0.75),
      }
    },
    [getFeatureStyle, selectedDistrictId],
  )

  useEffect(() => {
    if (geoJsonRef.current) {
      geoJsonRef.current.setStyle(computeStyle)
    }
  }, [computeStyle])

  const onEachFeature = useCallback(
    (feature, layer) => {
      const props = feature.properties || {}
      const name = props.district_name || props.shapeName || 'Wilayah Tidak Diketahui'
      layer.bindPopup(() => buildPopupElement(name, getPopupFields(props)), {
        closeButton: true,
        autoPanPadding: [24, 24],
      })

      layer.on({
        mouseover: () => {
          setHoveredFeature(feature)
        },
        mouseout: () => {
          setHoveredFeature((prev) => (prev === feature ? null : prev))
        },
        click: () => {
          onSelect?.(props)
        },
      })
    },
    [getPopupFields, onSelect],
  )

  if (!data?.features?.length) {
    return (
      <div className="glass-bento p-8 text-center text-sm text-zinc-400">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div
      className={
        compact
          ? 'glass-bento overflow-hidden'
          : 'map-console-frame overflow-hidden'
      }
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 ${
          compact ? 'px-4 py-3' : 'px-4 py-3.5'
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]" />
            <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-white">
              {title}
            </h3>
            {isRefreshing && (
              <span className="rounded-full border border-orange-500/35 bg-orange-500/15 px-2.5 py-0.5 text-[10.5px] font-medium text-orange-300">
                Memperbarui...
              </span>
            )}
          </div>
          {!compact && subtitle && (
            <p className="mt-0.5 pl-4 text-[12.5px] font-normal text-zinc-400">{subtitle}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setResetSeq((c) => c + 1)
            onSelect?.(null)
          }}
          className="btn-3d-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium"
        >
          <RotateCcw size={12} className="text-orange-400" />
          <span>Reset Peta</span>
        </button>
      </div>

      {toolbar && (
        <div className="border-y border-white/8 bg-white/[0.025] px-4 py-2.5">
          {toolbar}
        </div>
      )}

      <div
        className={`${
          compact ? 'border-y border-white/8 bg-[#080B11]' : 'map-viewport-recessed'
        } relative z-0 ${heightClass}`}
      >
        <MapContainer
          center={INDONESIA_CENTER}
          zoom={INDONESIA_ZOOM}
          minZoom={4}
          scrollWheelZoom={true}
          preferCanvas={true}
          style={{
            height: '100%',
            width: '100%',
            backgroundColor: '#080B11',
          }}
        >
          <GeoJSON
            ref={geoJsonRef}
            key={dataKey}
            data={data}
            style={computeStyle}
            onEachFeature={onEachFeature}
          />
          <SelectedFeature3DLayer
            selectedFeature={selectedFeature}
            hoveredFeature={hoveredFeature}
            getFeatureStyle={getFeatureStyle}
          />
          {normalizedMarkers.map((m) => (
            <Marker
              key={`fire-${m.district_id}`}
              position={[m.latitude, m.longitude]}
              icon={getFireDivIcon(m.size || 22, m.severe)}
              eventHandlers={{
                click: () => {
                  onSelect?.(m.props || m)
                },
              }}
            >
              <LeafletTooltip direction="top" offset={[0, -10]} opacity={0.96}>
                <div className="text-xs font-medium text-zinc-100">
                  {m.district_name}:{' '}
                  <span className="font-semibold text-orange-400">{m.badgeText}</span>
                </div>
              </LeafletTooltip>
            </Marker>
          ))}
          <MapFlyToDistrict
            selectedDistrictMeta={selectedDistrictMeta}
            selectedFeature={selectedFeature}
          />
          <MapResetControl triggerReset={resetSeq} />
          <ScaleControl position="bottomleft" />
        </MapContainer>

        {/* FLOATING 3D INTERACTIVE HUD CARD SAAT PETAK WILAYAH TERPILIH */}
        {selectedFeature?.properties && (
          <div className="pointer-events-auto absolute right-3 bottom-3 z-[500] hidden w-64 sm:block">
            <Tilt3DCard
              maxTilt={7}
              className="rounded-2xl border border-white/14 bg-[#10131C]/90 p-3 shadow-[0_20px_44px_-10px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-orange-400">
                    <Sparkles size={10} /> Sorotan Wilayah 3D
                  </span>
                  <h4 className="truncate text-[13.5px] font-semibold text-white">
                    {selectedFeature.properties.district_name ||
                      selectedFeature.properties.shapeName}
                  </h4>
                </div>
                <button
                  type="button"
                  aria-label="Tutup sorotan wilayah"
                  onClick={() => onSelect?.(null)}
                  className="rounded-full bg-white/10 p-1 text-zinc-400 transition hover:bg-orange-500 hover:text-white"
                >
                  <X size={12} />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {selectedHudFields.map(([lbl, val]) => (
                  <div
                    key={lbl}
                    className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-1.5"
                  >
                    <span className="block truncate text-[9.5px] font-normal text-zinc-400">
                      {lbl}
                    </span>
                    <span className="tabular-nums block truncate text-[11.5px] font-semibold text-zinc-100">
                      {val ?? '—'}
                    </span>
                  </div>
                ))}
              </div>
            </Tilt3DCard>
          </div>
        )}
      </div>

      <div
        className={
          compact
            ? 'bg-white/[0.02] px-4 py-2.5'
            : 'well-3d mt-2 px-4 py-3'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!compact && legendTitle && (
            <span className="text-[10.5px] font-medium uppercase tracking-wider text-zinc-400">
              {legendTitle}:
            </span>
          )}
          <div className="flex flex-wrap gap-x-3.5 gap-y-1.5">
            {legend.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs border border-white/20"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-[11px] font-normal text-zinc-300">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {!compact && footnote && (
          <p className="mt-2 text-[11.5px] leading-relaxed text-zinc-500">
            {footnote}
          </p>
        )}
      </div>
    </div>
  )
})

export default ChoroplethMap
