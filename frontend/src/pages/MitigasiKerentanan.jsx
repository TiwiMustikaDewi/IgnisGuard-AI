import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import Mitigation from './Mitigation'
import Vulnerability from './Vulnerability'

const TABS = [
  { id: 'mitigasi', label: 'Prioritas Mitigasi' },
  { id: 'kerentanan', label: 'Kerentanan Penduduk' },
]

export default function MitigasiKerentanan({ defaultTab = 'mitigasi', connected = false }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { sectionTabs, setSectionTab } = useAnalyticalContext()

  const rawTab = searchParams.get('tab')
  const activeTab = connected
    ? sectionTabs['mitigasi-risiko'] || defaultTab
    : rawTab === 'kerentanan' || rawTab === 'mitigasi'
      ? rawTab
      : defaultTab

  const handleSelectTab = (nextTab) => {
    setSectionTab('mitigasi-risiko', nextTab)
    if (!connected) {
      const next = new URLSearchParams(searchParams)
      if (nextTab === 'mitigasi') next.delete('tab')
      else next.set('tab', nextTab)
      setSearchParams(next, { replace: true })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="04 · Dampak Demografi & Solusi"
        title={
          activeTab === 'kerentanan'
            ? 'Profil Demografi'
            : 'Matriks Keputusan &'
        }
        accentText={activeTab === 'kerentanan' ? 'Warga Usia Rentan' : 'Prioritas Mitigasi'}
        accentTone="danger"
        description={
          activeTab === 'kerentanan'
            ? 'Pemetaan populasi anak (0–14 thn) & lansia (65+ thn) BPS 2025 pada wilayah berprediksi aktivitas tinggi.'
            : 'Integrasi skor bahaya AI dan tertil demografi rentan menjadi rekomendasi aksi lapangan serta laporan CSV.'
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

      {activeTab === 'kerentanan' ? (
        <Vulnerability embedded hideFilterBar={connected} />
      ) : (
        <Mitigation embedded hideFilterBar={connected} />
      )}
    </div>
  )
}
