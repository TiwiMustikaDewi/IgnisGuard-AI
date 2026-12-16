import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import Mitigation from './Mitigation'
import Vulnerability from './Vulnerability'

const TABS = [
  { id: 'mitigasi', label: 'Prioritas Mitigasi' },
  { id: 'kerentanan', label: 'Kerentanan Penduduk' },
]

export default function MitigasiKerentanan({ defaultTab = 'mitigasi' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab =
    rawTab === 'kerentanan' || rawTab === 'mitigasi' ? rawTab : defaultTab

  const handleSelectTab = (nextTab) => {
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'mitigasi') {
      next.delete('tab')
    } else {
      next.set('tab', nextTab)
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Modul 04 · Kerentanan & Mitigasi"
        title={
          activeTab === 'kerentanan'
            ? 'Kerentanan Penduduk'
            : 'Prioritas & Rekomendasi'
        }
        highlightText={activeTab === 'kerentanan' ? 'Usia Rentan' : 'Mitigasi Wilayah'}
        description={
          activeTab === 'kerentanan'
            ? 'Analisis jumlah anak (0–14 tahun) dan lansia (65+ tahun) BPS 2025 menurut kelas prediksi aktivitas hotspot sebagai indikator proksi paparan wilayah.'
            : 'Menggabungkan hasil prediksi aktivitas hotspot 2025 dengan tertil demografi penduduk rentan untuk menetapkan prioritas mitigasi dan laporan CSV.'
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

      {activeTab === 'kerentanan' ? (
        <Vulnerability embedded />
      ) : (
        <Mitigation embedded />
      )}
    </div>
  )
}
