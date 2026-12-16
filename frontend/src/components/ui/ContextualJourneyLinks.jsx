import { ArrowRight } from 'lucide-react'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'

const JOURNEY_ACTIONS = [
  {
    key: 'geospatial',
    navId: 'peta-iklim',
    tab: 'sebaran',
    path: '/peta-iklim?tab=sebaran',
    label: 'Peta Sebaran Hotspot',
  },
  {
    key: 'climate',
    navId: 'peta-iklim',
    tab: 'iklim',
    path: '/peta-iklim?tab=iklim',
    label: 'Analisis Iklim & ENSO',
  },
  {
    key: 'early-warning',
    navId: 'prediksi-model',
    tab: 'peringatan',
    path: '/prediksi-model?tab=peringatan',
    label: 'Prediksi AI 2025',
  },
  {
    key: 'model-performance',
    navId: 'prediksi-model',
    tab: 'evaluasi',
    path: '/prediksi-model?tab=evaluasi',
    label: 'Evaluasi Model AI',
  },
  {
    key: 'vulnerability',
    navId: 'mitigasi-risiko',
    tab: 'kerentanan',
    path: '/mitigasi-risiko?tab=kerentanan',
    label: 'Kerentanan Penduduk',
  },
  {
    key: 'mitigation',
    navId: 'mitigasi-risiko',
    tab: 'mitigasi',
    path: '/mitigasi-risiko?tab=mitigasi',
    label: 'Prioritas Mitigasi',
  },
]

export default function ContextualJourneyLinks({
  keys,
  overrides = {},
  title = 'Telusuri Modul Terhubung',
  compact = false,
}) {
  const { activeNavId, sectionTabs, navigateWithContext } = useAnalyticalContext()

  const actions = JOURNEY_ACTIONS.filter((action) => {
    if (activeNavId === action.navId && sectionTabs[action.navId] === action.tab) {
      return false
    }
    if (keys && keys.length) return keys.includes(action.key)
    return true
  })

  if (!actions.length) return null

  return (
    <div className={compact ? 'mt-3.5' : 'mt-4 border-t border-white/8 pt-3.5'}>
      {title && (
        <p className="mb-2 text-[10.5px] font-medium uppercase tracking-[0.07em] text-zinc-400">
          {title}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={() => navigateWithContext(action.path, overrides)}
            className="btn-3d-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium"
          >
            <span>{action.label}</span>
            <ArrowRight size={12} className="text-orange-400" />
          </button>
        ))}
      </div>
    </div>
  )
}
