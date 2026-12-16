import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import Geospatial from './Geospatial'
import Climate from './Climate'

const TABS = [
  { id: 'sebaran', label: 'Sebaran Hotspot' },
  { id: 'iklim', label: 'Iklim & ENSO' },
]

export default function PetaIklim({ defaultTab = 'sebaran' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab')
  const activeTab = rawTab === 'iklim' || rawTab === 'sebaran' ? rawTab : defaultTab

  const handleSelectTab = (nextTab) => {
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'sebaran') {
      next.delete('tab')
    } else {
      next.set('tab', nextTab)
    }
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Modul 02 · Peta & Kondisi Iklim"
        title={
          activeTab === 'iklim'
            ? 'Analisis Iklim, Tanah &'
            : 'Peta Sebaran Titik Panas'
        }
        highlightText={activeTab === 'iklim' ? 'Indeks ENSO' : 'Indonesia'}
        description={
          activeTab === 'iklim'
            ? 'Amati variasi suhu, curah hujan, kelembapan udara, kecepatan angin, kebasahan tanah, indeks ENSO, serta korelasi Spearman terhadap titik panas.'
            : 'Telusuri konsentrasi deteksi titik panas satelit VIIRS pada 519 fitur kabupaten/kota Indonesia berdasarkan periode bulan, tahun, dan wilayah.'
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

      {activeTab === 'iklim' ? <Climate embedded /> : <Geospatial embedded />}
    </div>
  )
}
