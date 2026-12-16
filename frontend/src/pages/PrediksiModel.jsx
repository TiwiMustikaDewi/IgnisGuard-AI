import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import EarlyWarning from './EarlyWarning'
import ModelPerformance from './ModelPerformance'

const TABS = [
  { id: 'peringatan', label: 'Peringatan Dini 2025' },
  { id: 'evaluasi', label: 'Evaluasi Model AI' },
]

export default function PrediksiModel({ defaultTab = 'peringatan', connected = false }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { sectionTabs, setSectionTab } = useAnalyticalContext()

  const rawTab = searchParams.get('tab')
  const activeTab = connected
    ? sectionTabs['prediksi-model'] || defaultTab
    : rawTab === 'evaluasi' || rawTab === 'peringatan'
      ? rawTab
      : defaultTab

  const handleSelectTab = (nextTab) => {
    setSectionTab('prediksi-model', nextTab)
    if (!connected) {
      const next = new URLSearchParams(searchParams)
      if (nextTab === 'peringatan') next.delete('tab')
      else next.set('tab', nextTab)
      setSearchParams(next, { replace: true })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="03 · Kecerdasan Buatan & Evaluasi"
        title={
          activeTab === 'evaluasi'
            ? 'Performa & Transparansi'
            : 'Peringatan Dini Hotspot'
        }
        accentText={activeTab === 'evaluasi' ? 'Model XGBoost' : '2 Bulan Lebih Awal'}
        accentTone="indigo"
        description={
          activeTab === 'evaluasi'
            ? 'Uji validasi XGBoost terhadap 3 baseline, matriks klasifikasi, kurva ROC/PR, dan kontribusi 15 fitur utama.'
            : 'Klasifikasi risiko bulanan XGBoost (ambang Tinggi 0,30) beserta komparasi aktual vs prediksi di 7 gugus pulau.'
        }
        tabs={
          <div className="glass-nav-capsule inline-flex gap-1 rounded-full p-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`rounded-full px-4 py-1.5 text-[12.5px] transition-all ${
                    isActive
                      ? 'glass-nav-pill-active font-semibold text-white'
                      : 'font-medium text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        }
      />

      {activeTab === 'evaluasi' ? (
        <ModelPerformance embedded />
      ) : (
        <EarlyWarning embedded hideFilterBar={connected} />
      )}
    </div>
  )
}
