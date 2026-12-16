import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader'
import useAnalyticalContext from '../hooks/useAnalyticalContext'
import Geospatial from './Geospatial'
import Climate from './Climate'

const TABS = [
  { id: 'sebaran', label: 'Sebaran Hotspot' },
  { id: 'iklim', label: 'Iklim & ENSO' },
]

export default function PetaIklim({ defaultTab = 'sebaran', connected = false }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { sectionTabs, setSectionTab } = useAnalyticalContext()

  const rawTab = searchParams.get('tab')
  const activeTab = connected
    ? sectionTabs['peta-iklim'] || defaultTab
    : rawTab === 'iklim' || rawTab === 'sebaran'
      ? rawTab
      : defaultTab

  const handleSelectTab = (nextTab) => {
    setSectionTab('peta-iklim', nextTab)
    if (!connected) {
      const next = new URLSearchParams(searchParams)
      if (nextTab === 'sebaran') next.delete('tab')
      else next.set('tab', nextTab)
      setSearchParams(next, { replace: true })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="02 · Spasial & Klimatologi"
        title={
          activeTab === 'iklim'
            ? 'Dinamika Iklim, Tanah &'
            : 'Peta Sebaran Titik Panas'
        }
        accentText={activeTab === 'iklim' ? 'Indeks ENSO' : 'Nusantara'}
        accentTone={activeTab === 'iklim' ? 'sky' : 'ember'}
        description={
          activeTab === 'iklim'
            ? 'Korelasi suhu, presipitasi, kelembapan tanah NASA POWER, dan anomali NOAA ONI terhadap aktivitas api.'
            : 'Eksplorasi 5 lapisan geospasial interaktif pada 519 wilayah kabupaten/kota Indonesia.'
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

      {activeTab === 'iklim' ? (
        <Climate embedded hideFilterBar={connected} />
      ) : (
        <Geospatial embedded hideFilterBar={connected} />
      )}
    </div>
  )
}
