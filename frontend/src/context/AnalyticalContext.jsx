import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnalyticalContext } from './analyticalStore'
import useApi from '../hooks/useApi'

const VALID_ACTIVITY = new Set(['All', 'Low', 'Moderate', 'High'])
const VALID_PRIORITY = new Set([
  'All',
  'Critical',
  'High',
  'Moderate',
  'Low',
  'Unavailable',
])

function parseYear(raw) {
  const n = Number(raw)
  if (Number.isInteger(n) && n >= 2018 && n <= 2025) {
    return n
  }
  return 2025
}

function parseMonth(raw) {
  if (raw == null || raw === '' || raw === 'all') return null
  const n = Number(raw)
  if (Number.isInteger(n) && n >= 1 && n <= 12) {
    return n
  }
  return null
}

function buildSearchParams(nextValues, extraParams = {}) {
  const sp = new URLSearchParams()
  if (nextValues.year != null && nextValues.year !== 2025) {
    sp.set('year', String(nextValues.year))
  }
  if (nextValues.month != null) {
    sp.set('month', String(nextValues.month))
  }
  if (nextValues.province) {
    sp.set('province', nextValues.province)
  }
  if (nextValues.districtId) {
    sp.set('districtId', nextValues.districtId)
  }
  if (nextValues.activityClass && nextValues.activityClass !== 'All') {
    sp.set('activityClass', nextValues.activityClass)
  }
  if (nextValues.mitigationPriority && nextValues.mitigationPriority !== 'All') {
    sp.set('mitigationPriority', nextValues.mitigationPriority)
  }
  Object.entries(extraParams).forEach(([k, v]) => {
    if (v != null && v !== '') {
      sp.set(k, String(v))
    }
  })
  return sp
}

export function AnalyticalProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()

  const districtsDirectory = useApi(
    '/api/geospatial/districts',
    {},
    { ttlMs: 30 * 60 * 1000 },
  )

  const year = parseYear(searchParams.get('year'))
  const month = parseMonth(searchParams.get('month'))
  const districtId = searchParams.get('districtId') || null
  const province = searchParams.get('province') || null

  const rawActivity = searchParams.get('activityClass')
  const activityClass = VALID_ACTIVITY.has(rawActivity) ? rawActivity : 'All'

  const rawPriority = searchParams.get('mitigationPriority')
  const mitigationPriority = VALID_PRIORITY.has(rawPriority) ? rawPriority : 'All'

  const effectivePredictionMonth = month ?? 9

  const allDistricts = useMemo(
    () => districtsDirectory.data || [],
    [districtsDirectory.data],
  )

  const districtLookup = useMemo(() => {
    const map = new Map()
    for (const item of allDistricts) {
      if (item?.district_id != null) {
        map.set(String(item.district_id), item)
      }
    }
    return map
  }, [allDistricts])

  const provinces = useMemo(() => {
    const set = new Set()
    for (const item of allDistricts) {
      if (item?.province_name) {
        set.add(item.province_name)
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [allDistricts])

  const filteredDistricts = useMemo(() => {
    if (!province) return allDistricts
    const target = province.toLowerCase()
    return allDistricts.filter(
      (item) => (item.province_name || '').toLowerCase() === target,
    )
  }, [allDistricts, province])

  const selectedDistrictMeta = useMemo(() => {
    if (!districtId) return null
    return districtLookup.get(String(districtId)) || { district_id: districtId }
  }, [districtId, districtLookup])

  const currentValues = useMemo(
    () => ({
      year,
      month,
      districtId,
      province,
      activityClass,
      mitigationPriority,
    }),
    [year, month, districtId, province, activityClass, mitigationPriority],
  )

  const updateContext = useCallback(
    (patch) => {
      const merged = { ...currentValues, ...patch }

      if ('province' in patch && patch.province && merged.districtId) {
        const meta = districtLookup.get(String(merged.districtId))
        if (
          meta?.province_name &&
          meta.province_name.toLowerCase() !== patch.province.toLowerCase()
        ) {
          merged.districtId = null
        }
      }

      if ('districtId' in patch && patch.districtId && merged.province) {
        const meta = districtLookup.get(String(patch.districtId))
        if (
          meta?.province_name &&
          meta.province_name.toLowerCase() !== merged.province.toLowerCase()
        ) {
          merged.province = null
        }
      }

      const activeTab = searchParams.get('tab')
      const nextSp = buildSearchParams(merged, activeTab ? { tab: activeTab } : {})
      setSearchParams(nextSp, { replace: false })
    },
    [currentValues, districtLookup, searchParams, setSearchParams],
  )

  const setYear = useCallback(
    (nextYear) => updateContext({ year: parseYear(nextYear) }),
    [updateContext],
  )

  const setMonth = useCallback(
    (nextMonth) => updateContext({ month: parseMonth(nextMonth) }),
    [updateContext],
  )

  const setProvince = useCallback(
    (nextProvince) =>
      updateContext({ province: nextProvince ? String(nextProvince) : null }),
    [updateContext],
  )

  const selectDistrict = useCallback(
    (districtInput) => {
      if (!districtInput) {
        updateContext({ districtId: null })
        return
      }
      const nextId =
        typeof districtInput === 'string'
          ? districtInput
          : String(
              districtInput.district_id ??
                districtInput.shapeID ??
                '',
            )
      if (!nextId) {
        updateContext({ districtId: null })
        return
      }
      updateContext({ districtId: nextId })
    },
    [updateContext],
  )

  const setActivityClass = useCallback(
    (nextClass) =>
      updateContext({
        activityClass: VALID_ACTIVITY.has(nextClass) ? nextClass : 'All',
      }),
    [updateContext],
  )

  const setMitigationPriority = useCallback(
    (nextPriority) =>
      updateContext({
        mitigationPriority: VALID_PRIORITY.has(nextPriority) ? nextPriority : 'All',
      }),
    [updateContext],
  )

  const resetFilters = useCallback(() => {
    const activeTab = searchParams.get('tab')
    const sp = new URLSearchParams()
    if (activeTab) sp.set('tab', activeTab)
    setSearchParams(sp, { replace: false })
  }, [searchParams, setSearchParams])

  const navigateWithContext = useCallback(
    (targetPath, overrides = {}) => {
      const [basePath, rawQuery] = targetPath.split('?')
      const extraParams = rawQuery
        ? Object.fromEntries(new URLSearchParams(rawQuery).entries())
        : {}
      const merged = { ...currentValues, ...overrides }
      if ('province' in overrides && overrides.province && merged.districtId) {
        const meta = districtLookup.get(String(merged.districtId))
        if (
          meta?.province_name &&
          meta.province_name.toLowerCase() !== overrides.province.toLowerCase()
        ) {
          merged.districtId = null
        }
      }
      if ('districtId' in overrides && overrides.districtId && merged.province) {
        const meta = districtLookup.get(String(overrides.districtId))
        if (
          meta?.province_name &&
          meta.province_name.toLowerCase() !== merged.province.toLowerCase()
        ) {
          merged.province = null
        }
      }
      const nextSp = buildSearchParams(merged, extraParams)
      const qs = nextSp.toString()
      navigate(qs ? `${basePath}?${qs}` : basePath)
    },
    [currentValues, districtLookup, navigate],
  )

  // Context query string without page-local 'tab' for top navigation links
  const contextSearchString = useMemo(() => {
    const sp = buildSearchParams(currentValues)
    const qs = sp.toString()
    return qs ? `?${qs}` : ''
  }, [currentValues])

  const value = useMemo(
    () => ({
      year,
      month,
      effectivePredictionMonth,
      districtId,
      province,
      activityClass,
      mitigationPriority,
      selectedDistrictMeta,
      allDistricts,
      filteredDistricts,
      provinces,
      districtsLoading: districtsDirectory.loading,
      contextSearchString,
      currentPath: location.pathname,
      setYear,
      setMonth,
      setProvince,
      selectDistrict,
      setActivityClass,
      setMitigationPriority,
      updateContext,
      resetFilters,
      navigateWithContext,
    }),
    [
      year,
      month,
      effectivePredictionMonth,
      districtId,
      province,
      activityClass,
      mitigationPriority,
      selectedDistrictMeta,
      allDistricts,
      filteredDistricts,
      provinces,
      districtsDirectory.loading,
      contextSearchString,
      location.pathname,
      setYear,
      setMonth,
      setProvince,
      selectDistrict,
      setActivityClass,
      setMitigationPriority,
      updateContext,
      resetFilters,
      navigateWithContext,
    ],
  )

  return (
    <AnalyticalContext.Provider value={value}>
      {children}
    </AnalyticalContext.Provider>
  )
}
