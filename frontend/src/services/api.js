const RAW_ENV_API = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/$/, '')

const IS_BROWSER_LOCALHOST =
  typeof window !== 'undefined' &&
  /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)

const CONFIGURED_API_URL =
  RAW_ENV_API || (IS_BROWSER_LOCALHOST ? 'http://localhost:8000' : '')

const IS_LOCAL_API = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  CONFIGURED_API_URL,
)

const LOCAL_FALLBACK_CANDIDATES = Array.from(
  new Set([
    CONFIGURED_API_URL,
    'http://localhost:8000',
    'http://localhost:8008',
    'http://localhost:8001',
    'http://127.0.0.1:8000',
    'http://127.0.0.1:8008',
  ]),
)

let activeApiUrl = CONFIGURED_API_URL
let discoveryPromise = null

async function discoverLocalIgnisBackend() {
  if (!IS_LOCAL_API) return null
  if (discoveryPromise) return discoveryPromise

  discoveryPromise = (async () => {
    for (const candidate of LOCAL_FALLBACK_CANDIDATES) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 2500)
      try {
        const res = await fetch(`${candidate}/api/health`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        if (res.ok) {
          const body = await res.json().catch(() => null)
          if (body?.service === 'IgnisGuard AI Backend') {
            activeApiUrl = candidate
            return candidate
          }
        }
      } catch {
        // Lanjut periksa kandidat port lokal berikutnya
      } finally {
        clearTimeout(timer)
      }
    }
    return null
  })().finally(() => {
    discoveryPromise = null
  })

  return discoveryPromise
}

const DEFAULT_TTL_MS = 5 * 60 * 1000
const DEFAULT_TIMEOUT_MS = 25000
const MAX_CACHE_ENTRIES = 180

const responseCache = new Map()
const inflightRequests = new Map()

export function buildApiUrl(endpoint, params = {}, baseOverride = activeApiUrl) {
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:8000'
  const url = baseOverride
    ? new URL(`${baseOverride}${endpoint}`)
    : new URL(endpoint, origin)
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b))

  for (const [key, value] of entries) {
    url.searchParams.set(key, String(value))
  }

  return url.toString()
}

export function getCachedApiData(endpoint, params = {}, ttlMs = DEFAULT_TTL_MS) {
  const key = buildApiUrl(endpoint, params)
  const entry = responseCache.get(key)
  if (!entry) return null

  if (Date.now() - entry.timestamp > ttlMs) {
    responseCache.delete(key)
    return null
  }

  return entry.data
}

export function clearApiCache(endpointPrefix) {
  if (!endpointPrefix) {
    responseCache.clear()
    return
  }

  for (const key of responseCache.keys()) {
    if (key.includes(endpointPrefix)) {
      responseCache.delete(key)
    }
  }
}

function setCachedData(key, data) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value
    if (oldestKey) responseCache.delete(oldestKey)
  }
  responseCache.set(key, { data, timestamp: Date.now() })
}

function withCallerAbort(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'))
  }

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })

    promise.then(
      (result) => {
        signal.removeEventListener('abort', onAbort)
        resolve(result)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

export async function apiGet(
  endpoint,
  params = {},
  signalOrOptions,
) {
  const options =
    signalOrOptions && 'aborted' in signalOrOptions
      ? { signal: signalOrOptions }
      : signalOrOptions || {}

  const {
    signal,
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    bypassCache = false,
  } = options

  const url = buildApiUrl(endpoint, params)

  if (!bypassCache) {
    const cached = responseCache.get(url)
    if (cached && Date.now() - cached.timestamp <= ttlMs) {
      return cached.data
    }
  }

  let sharedPromise = !bypassCache ? inflightRequests.get(url) : null

  if (!sharedPromise) {
    const timeoutController = new AbortController()
    const timerId = setTimeout(
      () => timeoutController.abort(new DOMException('Request timeout', 'TimeoutError')),
      timeoutMs,
    )

    const executeFetch = async (targetUrl, allowFallback = true) => {
      try {
        const response = await fetch(targetUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
          signal: timeoutController.signal,
        })

        if (!response.ok) {
          if (allowFallback && IS_LOCAL_API && response.status === 404) {
            const previousBase = activeApiUrl
            const foundBase = await discoverLocalIgnisBackend()
            if (foundBase && foundBase !== previousBase) {
              const retryUrl = buildApiUrl(endpoint, params, foundBase)
              return executeFetch(retryUrl, false)
            }
            if (!foundBase) {
              throw new Error(
                'Server backend IgnisGuard AI belum aktif (port 8000 sedang dipakai aplikasi lain).',
              )
            }
          }
          throw new Error(`API request failed (${response.status})`)
        }

        const data = await response.json()
        setCachedData(buildApiUrl(endpoint, params), data)
        return data
      } catch (err) {
        if (err?.name === 'TimeoutError' || timeoutController.signal.aborted) {
          throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)}s`)
        }
        if (allowFallback && IS_LOCAL_API && err instanceof TypeError) {
          const foundBase = await discoverLocalIgnisBackend()
          if (foundBase) {
            const retryUrl = buildApiUrl(endpoint, params, foundBase)
            return executeFetch(retryUrl, false)
          }
          throw new Error(
            'Server backend IgnisGuard AI belum dijalankan. Nyalakan FastAPI backend terlebih dahulu.',
          )
        }
        throw err
      }
    }

    sharedPromise = executeFetch(url, true).finally(() => {
      clearTimeout(timerId)
      inflightRequests.delete(url)
    })

    inflightRequests.set(url, sharedPromise)
  }

  return withCallerAbort(sharedPromise, signal)
}

export const api = {
  health: () => apiGet('/api/health'),

  overview: {
    summary: (params) => apiGet('/api/overview/summary', params),
    yearlyTrend: (params) => apiGet('/api/overview/yearly-trend', params),
    monthlyTrend: (params) => apiGet('/api/overview/monthly-trend', params),
    topDistricts: (params) => apiGet('/api/overview/top-districts', params),
  },

  geospatial: {
    boundaries: () =>
      apiGet('/api/geospatial/boundaries', {}, { ttlMs: 30 * 60 * 1000 }),
    hotspots: (params) => apiGet('/api/geospatial/hotspots', params),
    hotspotMap: (params) => apiGet('/api/geospatial/hotspot-map', params),
    predictionMap: (params) => apiGet('/api/geospatial/prediction-map', params),
    districts: (params) =>
      apiGet('/api/geospatial/districts', params, { ttlMs: 30 * 60 * 1000 }),
  },

  climate: {
    summary: (params) => apiGet('/api/climate/summary', params),
    monthlyTrend: (params) => apiGet('/api/climate/monthly-trend', params),
    districts: (params) => apiGet('/api/climate/districts', params),
    correlation: (params) => apiGet('/api/climate/correlation', params),
    enso: (params) => apiGet('/api/climate/enso', params),
  },

  earlyWarning: {
    summary: (params) => apiGet('/api/early-warning/summary', params),
    predictions: (params) => apiGet('/api/early-warning/predictions', params),
    priorityDistricts: (params) =>
      apiGet('/api/early-warning/priority-districts', params),
  },

  model: {
    summary: () => apiGet('/api/model/summary', {}, { ttlMs: 30 * 60 * 1000 }),
    comparison: () =>
      apiGet('/api/model/comparison', {}, { ttlMs: 30 * 60 * 1000 }),
    confusionMatrix: () =>
      apiGet('/api/model/confusion-matrix', {}, { ttlMs: 30 * 60 * 1000 }),
    classificationReport: () =>
      apiGet('/api/model/classification-report', {}, { ttlMs: 30 * 60 * 1000 }),
    monthlyPerformance: () =>
      apiGet('/api/model/monthly-performance', {}, { ttlMs: 30 * 60 * 1000 }),
    featureImportance: (params) =>
      apiGet('/api/model/feature-importance', params, { ttlMs: 30 * 60 * 1000 }),
    rocCurve: (params) =>
      apiGet('/api/model/roc-curve', params, { ttlMs: 30 * 60 * 1000 }),
    prCurve: (params) =>
      apiGet('/api/model/pr-curve', params, { ttlMs: 30 * 60 * 1000 }),
  },

  vulnerability: {
    summary: (params) =>
      apiGet('/api/vulnerability/summary', params, { ttlMs: 30 * 60 * 1000 }),
    composition: (params) =>
      apiGet('/api/vulnerability/composition', params, { ttlMs: 30 * 60 * 1000 }),
    provinces: () =>
      apiGet('/api/vulnerability/provinces', {}, { ttlMs: 30 * 60 * 1000 }),
    districts: (params) =>
      apiGet('/api/vulnerability/districts', params, { ttlMs: 30 * 60 * 1000 }),
    map: () => apiGet('/api/vulnerability/map', {}, { ttlMs: 30 * 60 * 1000 }),
    mapAttributes: () =>
      apiGet('/api/vulnerability/map-attributes', {}, { ttlMs: 30 * 60 * 1000 }),
    exposure: (params) => apiGet('/api/vulnerability/exposure', params),
    highActivityDistricts: (params) =>
      apiGet('/api/vulnerability/high-activity-districts', params),
  },

  mitigation: {
    summary: (params) => apiGet('/api/mitigation/summary', params),
    distribution: (params) => apiGet('/api/mitigation/distribution', params),
    districts: (params) => apiGet('/api/mitigation/districts', params),
    detail: (districtId, params) =>
      apiGet(
        `/api/mitigation/district/${encodeURIComponent(districtId)}`,
        params,
      ),
    map: (params) => apiGet('/api/mitigation/map', params),
    mapAttributes: (params) => apiGet('/api/mitigation/map-attributes', params),
    recommendations: () =>
      apiGet('/api/mitigation/recommendations', {}, { ttlMs: 30 * 60 * 1000 }),
    methodology: () =>
      apiGet('/api/mitigation/methodology', {}, { ttlMs: 30 * 60 * 1000 }),
  },
}
