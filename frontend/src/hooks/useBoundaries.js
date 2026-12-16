import { useMemo } from 'react'
import useApi from './useApi'

const BOUNDARY_TTL_MS = 30 * 60 * 1000

export function useBoundaries() {
  return useApi('/api/geospatial/boundaries', {}, { ttlMs: BOUNDARY_TTL_MS })
}

export function useMergedGeoJson(
  boundaries,
  records,
  mapProperties,
  metadata = {},
) {
  return useMemo(() => {
    if (!boundaries?.features?.length || !records) {
      return null
    }

    const lookup = new Map()
    for (const row of records) {
      if (row?.district_id != null) {
        lookup.set(String(row.district_id), row)
      }
    }

    const features = boundaries.features.map((feature) => {
      const baseProps = feature.properties || {}
      const districtId = String(baseProps.shapeID ?? baseProps.district_id ?? '')
      const record = lookup.get(districtId) || null
      const mergedProps = mapProperties
        ? mapProperties(baseProps, record)
        : record
          ? { ...baseProps, ...record, data_matched: true }
          : { ...baseProps, data_matched: false }

      return {
        type: 'Feature',
        properties: mergedProps,
        geometry: feature.geometry,
      }
    })

    return {
      type: 'FeatureCollection',
      metadata,
      features,
    }
  }, [boundaries, records, mapProperties, metadata])
}
