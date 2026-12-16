import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnalyticalContext } from './analyticalStore'
import { navigation, resolveSectionFromLocation } from '../constants/navigation'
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

  const initialRouteMeta = useMemo(
    () => resolveSectionFromLocation(location.pathname, location.search),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const [activeNavId, setActiveNavId] = useState(initialRouteMeta.navId)
  const [sectionTabs, setSectionTabs] = useState(() => ({
    'peta-iklim': initialRouteMeta.navId === 'peta-iklim' && initialRouteMeta.tab ? initialRouteMeta.tab : 'sebaran',
    'prediksi-model': initialRouteMeta.navId === 'prediksi-model' && initialRouteMeta.tab ? initialRouteMeta.tab : 'peringatan',
    'mitigasi-risiko': initialRouteMeta.navId === 'mitigasi-risiko' && initialRouteMeta.tab ? initialRouteMeta.tab : 'mitigasi',
  }))
  const [forceMountUpTo, setForceMountUpTo] = useState(() => {
    const idx = navigation.findIndex((n) => n.id === initialRouteMeta.navId)
    return Math.max(0, idx)
  })

  const programmaticScrollUntilRef = useRef(0)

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
      setSearchParams(nextSp, { replace: true })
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
    const sp = new URLSearchParams()
    setSearchParams(sp, { replace: true })
  }, [setSearchParams])

  const setSectionTab = useCallback((navId, tabId) => {
    if (!navId || !tabId) return
    setSectionTabs((prev) =>
      prev[navId] === tabId ? prev : { ...prev, [navId]: tabId },
    )
  }, [])

  const scrollToSection = useCallback((navId, tabOverride = null) => {
    const navItem = navigation.find((item) => item.id === navId) || navigation[0]
    const targetIdx = navigation.findIndex((item) => item.id === navItem.id)

    setActiveNavId(navItem.id)
    setForceMountUpTo((prev) => Math.max(prev, targetIdx))
    if (tabOverride) {
      setSectionTabs((prev) => ({ ...prev, [navItem.id]: tabOverride }))
    }

    programmaticScrollUntilRef.current = Date.now() + 850

    const performScroll = () => {
      if (navItem.id === 'ringkasan') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }
      const el = document.getElementById(navItem.sectionId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    requestAnimationFrame(() => {
      performScroll()
      setTimeout(performScroll, 120)
    })
  }, [])

  const reportScrollSpySection = useCallback((navId) => {
    if (Date.now() < programmaticScrollUntilRef.current) return
    setActiveNavId((prev) => (prev === navId ? prev : navId))
  }, [])

  // Sync direct browser back/forward (popstate) navigation to target section
  useEffect(() => {
    const onPopState = () => {
      const meta = resolveSectionFromLocation(
        window.location.pathname,
        window.location.search,
      )
      if (meta.tab) {
        setSectionTabs((prev) => ({ ...prev, [meta.navId]: meta.tab }))
      }
      if (window.location.pathname !== '/') {
        const idx = navigation.findIndex((n) => n.id === meta.navId)
        setForceMountUpTo((prev) => Math.max(prev, idx))
        setActiveNavId(meta.navId)
      }
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigateWithContext = useCallback(
    (targetPath, overrides = {}) => {
      const [basePath, rawQuery] = targetPath.split('?')
      const meta = resolveSectionFromLocation(basePath, rawQuery || '')

      const merged = { ...currentValues, ...overrides }
      if ('province' in overrides && overrides.province && merged.districtId) {
        const dMeta = districtLookup.get(String(merged.districtId))
        if (
          dMeta?.province_name &&
          dMeta.province_name.toLowerCase() !== overrides.province.toLowerCase()
        ) {
          merged.districtId = null
        }
      }
      if ('districtId' in overrides && overrides.districtId && merged.province) {
        const dMeta = districtLookup.get(String(overrides.districtId))
        if (
          dMeta?.province_name &&
          dMeta.province_name.toLowerCase() !== merged.province.toLowerCase()
        ) {
          merged.province = null
        }
      }

      const nextSp = buildSearchParams(merged)
      const qs = nextSp.toString()
      const cleanPath = location.pathname === '/' ? '/' : basePath
      navigate(qs ? `${cleanPath}?${qs}` : cleanPath, { replace: true })

      scrollToSection(meta.navId, meta.tab)
    },
    [currentValues, districtLookup, location.pathname, navigate, scrollToSection],
  )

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
      activeNavId,
      sectionTabs,
      forceMountUpTo,
      setSectionTab,
      scrollToSection,
      reportScrollSpySection,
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
      activeNavId,
      sectionTabs,
      forceMountUpTo,
      setSectionTab,
      scrollToSection,
      reportScrollSpySection,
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
