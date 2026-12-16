export const navigation = [
  {
    label: 'Ringkasan',
    path: '/',
    matchPaths: ['/'],
    description: 'Gambaran nasional hotspot, iklim & model',
    submenus: [
      { label: 'Ringkasan Nasional', path: '/' },
      { label: 'Tren Tahunan & Bulanan', path: '/#tren' },
      { label: 'Peringkat Wilayah', path: '/#peringkat' },
      { label: 'Alur Analisis', path: '/#alur' },
    ],
  },
  {
    label: 'Peta & Iklim',
    path: '/peta-iklim',
    matchPaths: ['/peta-iklim', '/geospatial', '/climate'],
    description: 'Sebaran hotspot wilayah, iklim & ENSO',
    submenus: [
      { label: 'Sebaran Hotspot', path: '/peta-iklim?tab=sebaran', tab: 'sebaran' },
      { label: 'Iklim & ENSO', path: '/peta-iklim?tab=iklim', tab: 'iklim' },
    ],
  },
  {
    label: 'Prediksi & Model',
    path: '/prediksi-model',
    matchPaths: ['/prediksi-model', '/early-warning', '/model-performance'],
    description: 'Peringatan dini 2025 & transparansi model AI',
    submenus: [
      { label: 'Peringatan Dini 2025', path: '/prediksi-model?tab=peringatan', tab: 'peringatan' },
      { label: 'Evaluasi Model AI', path: '/prediksi-model?tab=evaluasi', tab: 'evaluasi' },
    ],
  },
  {
    label: 'Kerentanan & Mitigasi',
    path: '/mitigasi-risiko',
    matchPaths: ['/mitigasi-risiko', '/vulnerability', '/mitigation'],
    description: 'Demografi rentan BPS 2025 & prioritas mitigasi',
    submenus: [
      { label: 'Prioritas Mitigasi', path: '/mitigasi-risiko?tab=mitigasi', tab: 'mitigasi' },
      { label: 'Kerentanan Penduduk', path: '/mitigasi-risiko?tab=kerentanan', tab: 'kerentanan' },
    ],
  },
]
