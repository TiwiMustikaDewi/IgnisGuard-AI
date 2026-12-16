import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet, buildApiUrl, getCachedApiData } from '../services/api'

const DEFAULT_TTL_MS = 5 * 60 * 1000

export default function useApi(endpoint, params = {}, options = {}) {
  const {
    enabled = true,
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = 25000,
    keepPreviousData = true,
  } = options

  const paramsKey = useMemo(() => buildApiUrl(endpoint, params), [endpoint, params])
  const [revision, setRevision] = useState(0)

  const cachedData = useMemo(() => {
    if (!enabled || revision > 0) return null
    return getCachedApiData(endpoint, params, ttlMs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, paramsKey, revision, ttlMs])

  const requestKey = enabled ? `${paramsKey}::${revision}` : null

  const [state, setState] = useState(() => ({
    key: null,
    data: cachedData,
    error: null,
  }))

  useEffect(() => {
    if (!enabled || !requestKey) return undefined
    if (revision === 0 && getCachedApiData(endpoint, params, ttlMs) !== null) {
      return undefined
    }

    const controller = new AbortController()
    const parsedParams = Object.fromEntries(new URL(paramsKey).searchParams.entries())

    apiGet(endpoint, parsedParams, {
      signal: controller.signal,
      ttlMs,
      timeoutMs,
      bypassCache: revision > 0,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setState({
            key: requestKey,
            data: result,
            error: null,
          })
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setState((prev) => ({
            key: requestKey,
            data: keepPreviousData ? prev.data : null,
            error: err?.message || 'Unable to load data',
          }))
        }
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, paramsKey, requestKey, enabled, ttlMs, timeoutMs, revision, keepPreviousData])

  const hasSettled = !enabled || cachedData !== null || state.key === requestKey
  const data =
    cachedData !== null
      ? cachedData
      : state.key === requestKey || keepPreviousData
        ? state.data
        : null
  const error = cachedData !== null ? null : state.key === requestKey ? state.error : null
  const isFetching = enabled && !hasSettled
  const loading = enabled && data === null && isFetching && !error

  const refetch = useCallback(() => {
    setRevision((value) => value + 1)
  }, [])

  return {
    data,
    loading,
    isFetching,
    error,
    refetch,
  }
}
