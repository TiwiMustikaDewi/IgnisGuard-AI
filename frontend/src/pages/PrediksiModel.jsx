import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import EarlyWarning from './EarlyWarning'
import ModelPerformance from './ModelPerformance'

const TABS = [
  { id: 'peringatan', label: 'Peringatan Dini 2025' },
  { id: 'evaluasi', label: 'Evaluasi Model AI' },
]

export default function PrediksiModel({ defaultTab = 'peringatan' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab =
    rawTab === 'evaluasi' || rawTab === 'peringatan' ? rawTab : defaultTab

  const handleSelectTab = (nextTab) => {
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'peringatan') {
      next.delete('tab')
    } else {
      next.set('tab', nextTab)
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Modul 03 · Prediksi & Evaluasi Model AI"
        title={
          activeTab === 'evaluasi'
            ? 'Performa & Transparansi'
            : 'Prediksi Aktivitas Hotspot'
        }
        highlightText={activeTab === 'evaluasi' ? 'Model AI 2025' : 'Bulanan 2025'}
        description={
          activeTab === 'evaluasi'
            ? 'Evaluasi lengkap keandalan model XGBoost terhadap pembanding historis, matriks klasifikasi, kurva ROC/Presisi-Daya Tangkap, dan fitur paling berpengaruh pada data uji 2025.'
            : 'Hasil klasifikasi historis aktivitas titik panas bulanan oleh XGBoost (ambang kelas Tinggi 0,30) pada data uji terpisah tahun 2025.'
        }
        tabs={
          <div className="well-3d inline-flex gap-1.5 p-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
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
        <EarlyWarning embedded />
      )}
    </div>
  )
}
