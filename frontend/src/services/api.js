
const API_URL = (
  import.meta.env.VITE_API_URL ||
  'http://localhost:8000'
).replace(/\/$/, '')

export async function apiGet(
  endpoint,
  params = {},
  signal
) {
  const url = new URL(`${API_URL}${endpoint}`)

  Object.entries(params).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== ''
    ) {
      url.searchParams.set(key, value)
    }
  })

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  })

  if (!response.ok) {
    throw new Error(
      `API request failed: ${response.status}`
    )
  }

  return response.json()
}

export const api = {
  health: () => apiGet('/api/health'),

  overview: {
    summary: (params) =>
      apiGet('/api/overview/summary', params),

    yearlyTrend: () =>
      apiGet('/api/overview/yearly-trend'),

    monthlyTrend: (params) =>
      apiGet('/api/overview/monthly-trend', params),

    topDistricts: (params) =>
      apiGet('/api/overview/top-districts', params),
  },

  geospatial: {
    boundaries: () =>
      apiGet('/api/geospatial/boundaries'),

    hotspots: (params) =>
      apiGet('/api/geospatial/hotspots', params),

    hotspotMap: (params) =>
      apiGet('/api/geospatial/hotspot-map', params),

    predictionMap: (params) =>
      apiGet('/api/geospatial/prediction-map', params),

    districts: () =>
      apiGet('/api/geospatial/districts'),
  },

  climate: {
    summary: (params) =>
      apiGet('/api/climate/summary', params),

    monthlyTrend: (params) =>
      apiGet('/api/climate/monthly-trend', params),

    districts: (params) =>
      apiGet('/api/climate/districts', params),

    correlation: (params) =>
      apiGet('/api/climate/correlation', params),

    enso: (params) =>
      apiGet('/api/climate/enso', params),
  },

  earlyWarning: {
    summary: (params) =>
      apiGet('/api/early-warning/summary', params),

    predictions: (params) =>
      apiGet('/api/early-warning/predictions', params),

    priorityDistricts: (params) =>
      apiGet('/api/early-warning/priority-districts', params),
  },

  model: {
    summary: () =>
      apiGet('/api/model/summary'),

    comparison: () =>
      apiGet('/api/model/comparison'),

    confusionMatrix: () =>
      apiGet('/api/model/confusion-matrix'),

    classificationReport: () =>
      apiGet('/api/model/classification-report'),

    monthlyPerformance: () =>
      apiGet('/api/model/monthly-performance'),

    featureImportance: (params) =>
      apiGet('/api/model/feature-importance', params),

    rocCurve: () =>
      apiGet('/api/model/roc-curve'),

    prCurve: () =>
      apiGet('/api/model/pr-curve'),
  },

  vulnerability: {
    summary: () =>
      apiGet('/api/vulnerability/summary'),

    composition: () =>
      apiGet('/api/vulnerability/composition'),

    provinces: () =>
      apiGet('/api/vulnerability/provinces'),

    districts: (params) =>
      apiGet('/api/vulnerability/districts', params),

    map: () =>
      apiGet('/api/vulnerability/map'),

    exposure: (params) =>
      apiGet('/api/vulnerability/exposure', params),

    highActivityDistricts: (params) =>
      apiGet(
        '/api/vulnerability/high-activity-districts',
        params
      ),
  },

  mitigation: {
    summary: (params) =>
      apiGet('/api/mitigation/summary', params),

    distribution: (params) =>
      apiGet('/api/mitigation/distribution', params),

    districts: (params) =>
      apiGet('/api/mitigation/districts', params),

    detail: (districtId, params) =>
      apiGet(
        `/api/mitigation/district/${encodeURIComponent(districtId)}`,
        params
      ),

    map: (params) =>
      apiGet('/api/mitigation/map', params),

    recommendations: () =>
      apiGet('/api/mitigation/recommendations'),

    methodology: () =>
      apiGet('/api/mitigation/methodology'),
  },
}
