import { memo, useCallback, useMemo } from 'react'
import ChoroplethMap from './ChoroplethMap'
import {
  formatActivityLabel,
  formatDecimal,
  formatMonth,
  formatNumber,
  formatPercent,
} from '../../utils/formatters'

const HOTSPOT_LEGEND = [
  { label: 'Tidak ada deteksi (0)', color: '#E2E8F0' },
  { label: '1–10 titik panas', color: '#FDE047' },
  { label: '11–50 titik panas', color: '#FB923C' },
  { label: '51–100 titik panas', color: '#EA580C' },
  { label: '101–500 titik panas', color: '#DC2626' },
  { label: 'Di atas 500 titik panas', color: '#7F1D1D' },
  { label: 'Arsip tidak tersedia', color: '#94A3B8' },
]

const DROUGHT_LEGEND = [
  { label: 'Basah (≥ 0,75)', color: '#0284C7' },
  { label: 'Lembap (0,65–0,74)', color: '#38BDF8' },
  { label: 'Sedang (0,55–0,64)', color: '#FCD34D' },
  { label: 'Kering (0,45–0,54)', color: '#EA580C' },
  { label: 'Sangat Kering (< 0,45)', color: '#B91C1C' },
  { label: 'Tidak Tersedia', color: '#94A3B8' },
]

const TEMP_LEGEND = [
  { label: 'Sejuk (< 29 °C)', color: '#38BDF8' },
  { label: 'Hangat (29–31 °C)', color: '#FCD34D' },
  { label: 'Panas (31–33 °C)', color: '#F97316' },
  { label: 'Ekstrem (> 33 °C)', color: '#DC2626' },
  { label: 'Tidak Tersedia', color: '#94A3B8' },
]

const RAIN_LEGEND = [
  { label: 'Sangat Minim (< 60 mm)', color: '#DC2626' },
  { label: 'Rendah (60–120 mm)', color: '#F59E0B' },
  { label: 'Sedang (120–220 mm)', color: '#38BDF8' },
  { label: 'Lebat (> 220 mm)', color: '#0369A1' },
  { label: 'Tidak Tersedia', color: '#94A3B8' },
]

const PREDICTION_LEGEND = [
  { label: 'Rendah (0–1 hotspot)', color: '#16A34A' },
  { label: 'Sedang (2–16 hotspot)', color: '#F59E0B' },
  { label: 'Tinggi (≥ 17 hotspot)', color: '#DC2626' },
  { label: 'Tidak Tersedia', color: '#94A3B8' },
]

function getHotspotColor(value) {
  if (value == null) return '#94A3B8'
  if (value === 0) return '#E2E8F0'
  if (value <= 10) return '#FDE047'
  if (value <= 50) return '#FB923C'
  if (value <= 100) return '#EA580C'
  if (value <= 500) return '#DC2626'
  return '#7F1D1D'
}

function getDroughtColor(wetness) {
  if (wetness == null) return '#94A3B8'
  if (wetness < 0.45) return '#B91C1C'
  if (wetness < 0.55) return '#EA580C'
  if (wetness < 0.65) return '#FCD34D'
  if (wetness < 0.75) return '#38BDF8'
  return '#0284C7'
}

function getTempColor(tempMax) {
  if (tempMax == null) return '#94A3B8'
  if (tempMax > 33) return '#DC2626'
  if (tempMax >= 31) return '#F97316'
  if (tempMax >= 29) return '#FCD34D'
  return '#38BDF8'
}

function getRainColor(rain) {
  if (rain == null) return '#94A3B8'
  if (rain < 60) return '#DC2626'
  if (rain < 120) return '#F59E0B'
  if (rain <= 220) return '#38BDF8'
  return '#0369A1'
}

function getPredictionColor(label) {
  if (label === 'Low') return '#16A34A'
  if (label === 'Moderate') return '#F59E0B'
  if (label === 'High') return '#DC2626'
  return '#94A3B8'
}

const LAYER_META = {
  hotspot: {
    title: 'Peta Kepadatan Titik Panas Indonesia',
    legendTitle: 'Jumlah Deteksi Titik Panas Satelit VIIRS',
    legend: HOTSPOT_LEGEND,
    footnote:
      'Warna menunjukkan jumlah deteksi titik panas satelit NOAA-20. Titik panas menandakan anomali suhu permukaan yang perlu diverifikasi di lapangan.',
  },
  drought_soil: {
    title: 'Lapisan Faktor Pemicu: Kekeringan Tanah Permukaan',
    legendTitle: 'Indeks Kebasahan Tanah Atas NASA POWER (GWETTOP 0–1)',
    legend: DROUGHT_LEGEND,
    footnote:
      'Semakin rendah nilai kebasahan tanah (oranye/merah), semakin kering kondisi permukaan lahan sehingga lebih mudah tersulut api.',
  },
  temperature: {
    title: 'Lapisan Faktor Pemicu: Suhu Udara Maksimum',
    legendTitle: 'Suhu Maksimum Bulanan NASA POWER (°C)',
    legend: TEMP_LEGEND,
    footnote:
      'Suhu maksimum tinggi mempercepat penguapan air dari permukaan vegetasi dan lahan gambut.',
  },
  rainfall: {
    title: 'Lapisan Faktor Pemicu: Ketersediaan Curah Hujan',
    legendTitle: 'Curah Hujan Bulanan NASA POWER (mm/bulan)',
    legend: RAIN_LEGEND,
    footnote:
      'Wilayah merah dengan curah hujan di bawah 60 mm/bulan menandakan kondisi bulan sangat kering.',
  },
  prediction: {
    title: 'Lapisan Prediksi Risiko Aktivitas AI (Tahun 2025)',
    legendTitle: 'Kategori Prediksi Aktivitas XGBoost 2025',
    legend: PREDICTION_LEGEND,
    footnote:
      'Hasil evaluasi historis model XGBoost tahun 2025 (ambang kelas Tinggi 0,30) berdasarkan fitur iklim dan riwayat api sebelumnya.',
  },
}

const HotspotMap = memo(function HotspotMap({
  data,
  year,
  month,
  provinceFilter,
  selectedDistrictId,
  selectedDistrictMeta,
  onSelect,
  isRefreshing = false,
  layerMode = 'hotspot',
  highlightDrySoil = false,
  highlightLowRain = false,
  showFireMarkers = true,
  toolbar = null,
  heightClass,
  compact = false,
}) {
  const meta = LAYER_META[layerMode] || LAYER_META.hotspot

  const fireMarkers = useMemo(() => {
    if (!showFireMarkers || !data?.features?.length) return []
    return data.features
      .map((f) => f.properties || {})
      .filter((p) => {
        if (!p.hotspot_count || p.hotspot_count <= 0) return false
        if (p.latitude == null || p.longitude == null) return false
        if (
          provinceFilter &&
          (p.province_name || '').toLowerCase() !== provinceFilter.toLowerCase()
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => b.hotspot_count - a.hotspot_count)
      .slice(0, 55)
      .map((p) => ({
        district_id: p.district_id,
        district_name: p.district_name,
        latitude: p.latitude,
        longitude: p.longitude,
        size: p.hotspot_count > 300 ? 28 : p.hotspot_count > 50 ? 22 : 17,
        severe: p.hotspot_count > 50,
        badgeText: `${formatNumber(p.hotspot_count)} titik panas`,
        props: p,
      }))
  }, [showFireMarkers, data, provinceFilter])

  const getFeatureStyle = useCallback(
    (feature) => {
      const props = feature.properties || {}
      const visible =
        !provinceFilter ||
        (props.province_name || '').toLowerCase() === provinceFilter.toLowerCase()

      let fillColor = '#E2E8F0'
      if (layerMode === 'drought_soil') fillColor = getDroughtColor(props.GWETTOP)
      else if (layerMode === 'temperature') fillColor = getTempColor(props.T2M_MAX)
      else if (layerMode === 'rainfall') fillColor = getRainColor(props.rainfall_monthly_mm)
      else if (layerMode === 'prediction') fillColor = getPredictionColor(props.predicted_label)
      else fillColor = getHotspotColor(props.hotspot_count)

      const isDryOverlay = highlightDrySoil && props.GWETTOP != null && props.GWETTOP < 0.55
      const isLowRainOverlay =
        highlightLowRain &&
        props.rainfall_monthly_mm != null &&
        props.rainfall_monthly_mm < 60

      const emphasizeBorder = isDryOverlay || isLowRainOverlay

      return {
        fillColor,
        color: isDryOverlay ? '#7F1D1D' : isLowRainOverlay ? '#B45309' : '#64748B',
        weight: emphasizeBorder ? 1.8 : 0.6,
        dashArray: isLowRainOverlay && !isDryOverlay ? '3 3' : undefined,
        opacity: visible ? (emphasizeBorder ? 0.95 : 0.75) : 0.2,
        fillOpacity: visible ? 0.86 : 0.14,
      }
    },
    [provinceFilter, layerMode, highlightDrySoil, highlightLowRain],
  )

  const getPopupFields = useCallback(
    (props) => {
      const base = [
        ['Provinsi', props.province_name || 'Tidak Tersedia'],
        ['Periode', month ? `${formatMonth(month)} ${year}` : `Sepanjang ${year}`],
        ['Titik panas VIIRS', formatNumber(props.hotspot_count)],
        ['Kepercayaan tinggi', formatNumber(props.high_confidence_count)],
      ]
      if (props.GWETTOP != null) {
        base.push(['Kebasahan tanah', formatDecimal(props.GWETTOP, 2)])
      }
      if (props.T2M_MAX != null) {
        base.push(['Suhu maks / Hujan', `${formatDecimal(props.T2M_MAX, 1)} °C / ${formatDecimal(props.rainfall_monthly_mm, 0)} mm`])
      }
      if (props.predicted_label) {
        base.push(['Prediksi AI 2025', `${formatActivityLabel(props.predicted_label)} (${formatPercent(props.probability_high)})`])
      }
      return base
    },
    [year, month],
  )

  return (
    <ChoroplethMap
      title={meta.title}
      subtitle="Klik poligon kabupaten/kota di peta untuk membaca faktor lingkungan, prediksi AI, dan mitigasi wilayah tersebut."
      data={data}
      dataKey={`hotspot-${year}-${month || 'all'}-${layerMode}`}
      getFeatureStyle={getFeatureStyle}
      getPopupFields={getPopupFields}
      legend={meta.legend}
      legendTitle={meta.legendTitle}
      footnote={meta.footnote}
      emptyMessage="Data peta geospasial belum tersedia."
      selectedDistrictId={selectedDistrictId}
      selectedDistrictMeta={selectedDistrictMeta}
      onSelect={onSelect}
      isRefreshing={isRefreshing}
      toolbar={toolbar}
      fireMarkers={fireMarkers}
      heightClass={heightClass}
      compact={compact}
    />
  )
})

export default HotspotMap
