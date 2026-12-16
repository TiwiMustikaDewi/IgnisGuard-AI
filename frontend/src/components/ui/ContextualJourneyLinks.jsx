import { ArrowRight } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'

const JOURNEY_ACTIONS = [
  {
    key: 'geospatial',
    path: '/peta-iklim?tab=sebaran',
    label: 'Lihat Peta Sebaran Hotspot',
  },
  {
    key: 'climate',
    path: '/peta-iklim?tab=iklim',
    label: 'Analisis Kondisi Iklim',
  },
  {
    key: 'early-warning',
    path: '/prediksi-model?tab=peringatan',
    label: 'Lihat Prediksi Aktivitas 2025',
  },
  {
    key: 'model-performance',
    path: '/prediksi-model?tab=evaluasi',
    label: 'Pelajari Performa Model AI',
  },
  {
    key: 'vulnerability',
    path: '/mitigasi-risiko?tab=kerentanan',
    label: 'Cek Kerentanan Penduduk',
  },
  {
    key: 'mitigation',
    path: '/mitigasi-risiko?tab=mitigasi',
    label: 'Lihat Rekomendasi Mitigasi',
  },
]

export default function ContextualJourneyLinks({
  keys,
  overrides = {},
  title = 'Lanjutkan Alur Analisis (Filter Tetap Terjaga)',
  compact = false,
}) {
  const location = useLocation()
  const { navigateWithContext } = useAnalyticalContext()

  const actions = JOURNEY_ACTIONS.filter((action) => {
    const [base, query] = action.path.split('?')
    const tabParam = new URLSearchParams(query).get('tab')
    const currentTab = new URLSearchParams(location.search).get('tab')
    if (location.pathname === base && currentTab === tabParam) return false
    if (keys && keys.length) return keys.includes(action.key)
    return true
  })

  if (!actions.length) return null

  return (
    <div className={compact ? 'mt-4' : 'mt-5 border-t border-slate-200/70 pt-4'}>
      {title && (
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
          {title}
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={() => navigateWithContext(action.path, overrides)}
            className="btn-3d-pill inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
          >
            <span>{action.label}</span>
            <ArrowRight size={13} className="text-[#EA580C]" />
          </button>
        ))}
      </div>
    </div>
  )
}
