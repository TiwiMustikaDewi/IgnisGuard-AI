export const navigation = [
  {
    id: 'ringkasan',
    sectionId: 'section-ringkasan',
    label: 'Ringkasan',
    shortLabel: 'Ringkasan',
    path: '/',
    matchPaths: ['/'],
    description: 'Telemetri nasional, simulasi 3D & tren hotspot',
  },
  {
    id: 'peta-iklim',
    sectionId: 'section-peta-iklim',
    label: 'Peta & Iklim',
    shortLabel: 'Peta & Iklim',
    path: '/peta-iklim',
    matchPaths: ['/peta-iklim', '/geospatial', '/climate'],
    description: 'Lapisan geospasial 3D, cuaca & korelasi ENSO',
    tabs: [
      { id: 'sebaran', label: 'Sebaran Hotspot' },
      { id: 'iklim', label: 'Iklim & ENSO' },
    ],
  },
  {
    id: 'prediksi-model',
    sectionId: 'section-prediksi-model',
    label: 'Prediksi AI',
    shortLabel: 'Prediksi AI',
    path: '/prediksi-model',
    matchPaths: ['/prediksi-model', '/early-warning', '/model-performance'],
    description: 'Peringatan dini -2 bulan & evaluasi XGBoost',
    tabs: [
      { id: 'peringatan', label: 'Peringatan Dini 2025' },
      { id: 'evaluasi', label: 'Evaluasi Model AI' },
    ],
  },
  {
    id: 'mitigasi-risiko',
    sectionId: 'section-mitigasi-risiko',
    label: 'Mitigasi & Risiko',
    shortLabel: 'Mitigasi',
    path: '/mitigasi-risiko',
    matchPaths: ['/mitigasi-risiko', '/vulnerability', '/mitigation'],
    description: 'Prioritas tindakan & warga rentan BPS 2025',
    tabs: [
      { id: 'mitigasi', label: 'Prioritas Mitigasi' },
      { id: 'kerentanan', label: 'Kerentanan Penduduk' },
    ],
  },
]

export function resolveSectionFromLocation(pathname, search = '') {
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const tab = sp.get('tab')

  if (pathname === '/climate') {
    return { sectionId: 'section-peta-iklim', navId: 'peta-iklim', tab: 'iklim' }
  }
  if (pathname === '/geospatial' || pathname === '/peta-iklim') {
    return {
      sectionId: 'section-peta-iklim',
      navId: 'peta-iklim',
      tab: tab === 'iklim' ? 'iklim' : 'sebaran',
    }
  }
  if (pathname === '/model-performance') {
    return { sectionId: 'section-prediksi-model', navId: 'prediksi-model', tab: 'evaluasi' }
  }
  if (pathname === '/early-warning' || pathname === '/prediksi-model') {
    return {
      sectionId: 'section-prediksi-model',
      navId: 'prediksi-model',
      tab: tab === 'evaluasi' ? 'evaluasi' : 'peringatan',
    }
  }
  if (pathname === '/vulnerability') {
    return { sectionId: 'section-mitigasi-risiko', navId: 'mitigasi-risiko', tab: 'kerentanan' }
  }
  if (pathname === '/mitigation' || pathname === '/mitigasi-risiko') {
    return {
      sectionId: 'section-mitigasi-risiko',
      navId: 'mitigasi-risiko',
      tab: tab === 'kerentanan' ? 'kerentanan' : 'mitigasi',
    }
  }
  return { sectionId: 'section-ringkasan', navId: 'ringkasan', tab: null }
}
