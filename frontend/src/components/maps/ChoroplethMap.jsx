import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, GeoJSON, Marker, ScaleControl, Tooltip as LeafletTooltip, useMap } from 'react-leaflet'
import L from 'leaflet'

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

const INDONESIA_CENTER = [-2.5, 118]
const INDONESIA_ZOOM = 5

function MapResetControl({ triggerReset }) {
  const map = useMap()

  useEffect(() => {
    if (triggerReset > 0) {
      map.setView(INDONESIA_CENTER, INDONESIA_ZOOM, { animate: true })
    }
  }, [map, triggerReset])

  return null
}

function MapFlyToDistrict({ selectedDistrictMeta }) {
  const map = useMap()

  useEffect(() => {
    if (
      selectedDistrictMeta?.latitude != null &&
      selectedDistrictMeta?.longitude != null
    ) {
      const currentZoom = map.getZoom()
      map.setView(
        [selectedDistrictMeta.latitude, selectedDistrictMeta.longitude],
        Math.max(currentZoom, 7),
        { animate: true },
      )
    }
  }, [
    map,
    selectedDistrictMeta?.district_id,
    selectedDistrictMeta?.latitude,
    selectedDistrictMeta?.longitude,
  ])

  return null
}

function buildPopupElement(title, fields) {
  const popup = document.createElement('div')
  const heading = document.createElement('strong')
  heading.textContent = title || 'Wilayah Tidak Diketahui'
  popup.appendChild(heading)

  for (const [label, value] of fields) {
    const paragraph = document.createElement('p')
    paragraph.textContent = `${label}: ${value ?? 'Tidak Tersedia'}`
    popup.appendChild(paragraph)
  }

  return popup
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
  heightClass = 'h-[340px] sm:h-[440px] lg:h-[560px]',
  toolbar = null,
  fireMarkers = [],
  compact = false,
}) {
  const geoJsonRef = useRef(null)
  const [resetSeq, setResetSeq] = useState(0)

  const normalizedMarkers = useMemo(
    () =>
      (fireMarkers || []).filter(
        (m) => m && m.latitude != null && m.longitude != null,
      ),
    [fireMarkers],
  )

  const computeStyle = useCallback(
    (feature) => {
      const base = getFeatureStyle(feature)
      const fid = String(
        feature?.properties?.district_id ?? feature?.properties?.shapeID ?? '',
      )
      const isSelected = Boolean(selectedDistrictId && fid === String(selectedDistrictId))
      if (!isSelected) return base

      return {
        ...base,
        color: '#143326',
        weight: 2.8,
        opacity: 1,
        fillOpacity: Math.max(base.fillOpacity ?? 0.85, 0.95),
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
      const fields = getPopupFields(props)
      layer.bindPopup(() => buildPopupElement(name, fields))

      layer.on({
        mouseover: (event) => {
          event.target.setStyle({
            weight: 2,
            color: '#0F172A',
            fillOpacity: 0.95,
          })
        },
        mouseout: (event) => {
          event.target.setStyle(computeStyle(feature))
        },
        click: () => {
          onSelect?.(props)
        },
      })
    },
    [getPopupFields, computeStyle, onSelect],
  )

  if (!data?.features?.length) {
    return (
      <div className="ios-card p-8 text-center text-sm text-[#475569]">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className={compact ? 'overflow-hidden rounded-2xl border border-slate-200/90 bg-white' : 'map-console-frame overflow-hidden'}>
      <div className={`flex flex-wrap items-center justify-between gap-3 ${compact ? 'px-4 py-2.5' : 'px-4 py-3.5'}`}>
        <div>
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C] shadow-[0_0_8px_rgba(234,88,12,0.55)]" />
            <h2 className={compact ? 'text-sm font-bold text-[#0F172A] sm:text-base' : 'text-base font-bold text-[#0F172A] md:text-lg'}>
              {title}
            </h2>
            {isRefreshing && (
              <span className="rounded-full bg-[#FDBA74] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A] shadow-xs">
                Memperbarui...
              </span>
            )}
          </div>
          {!compact && <p className="mt-0.5 pl-5 text-xs text-[#475569]">{subtitle}</p>}
        </div>

        <button
          type="button"
          onClick={() => {
            setResetSeq((c) => c + 1)
            onSelect?.(null)
          }}
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-100"
        >
          Reset Peta
        </button>
      </div>

      {toolbar && (
        <div className="border-t border-b border-slate-100 bg-slate-50/85 px-4 py-3">
          {toolbar}
        </div>
      )}

      <div className={`${compact ? 'bg-[#EEF2F6]' : 'map-viewport-recessed'} relative z-0 ${heightClass}`}>
        <MapContainer
          center={INDONESIA_CENTER}
          zoom={INDONESIA_ZOOM}
          minZoom={4}
          scrollWheelZoom={true}
          preferCanvas={true}
          style={{
            height: '100%',
            width: '100%',
            backgroundColor: '#EDF2EE',
          }}
        >
          <GeoJSON
            ref={geoJsonRef}
            key={dataKey}
            data={data}
            style={computeStyle}
            onEachFeature={onEachFeature}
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
                <div className="text-xs font-semibold text-[#0F172A]">
                  {m.district_name}:{' '}
                  <span className="font-bold text-[#DC2626]">{m.badgeText}</span>
                </div>
              </LeafletTooltip>
            </Marker>
          ))}
          <MapFlyToDistrict selectedDistrictMeta={selectedDistrictMeta} />
          <MapResetControl triggerReset={resetSeq} />
          <ScaleControl position="bottomleft" />
        </MapContainer>
      </div>

      <div className={compact ? 'border-t border-slate-100 bg-slate-50/70 px-4 py-2.5' : 'well-3d mt-2 p-4'}>
        {!compact && legendTitle && (
          <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
            {legendTitle}
          </h3>
        )}

        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {legend.map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <span
                className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-[11px] font-medium text-[#0F172A] sm:text-xs">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        {!compact && footnote && (
          <p className="mt-3.5 text-xs leading-relaxed text-[#475569]">
            {footnote}
          </p>
        )}
      </div>
    </div>
  )
})

export default ChoroplethMap
