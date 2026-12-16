import { memo, useCallback, useMemo } from 'react'
import ChoroplethMap from './ChoroplethMap'
import {
  formatActivityLabel,
  formatMonth,
  formatNumber,
  formatPercent,
} from '../../utils/formatters'

const COLORS = {
  Low: '#16A34A',
  Moderate: '#F59E0B',
  High: '#DC2626',
  Unavailable: '#94A3B8',
}

const LEGEND = [
  { label: 'Rendah (0–1 hotspot)', color: COLORS.Low },
  { label: 'Sedang (2–16 hotspot)', color: COLORS.Moderate },
  { label: 'Tinggi (≥ 17 hotspot)', color: COLORS.High },
  { label: 'Tidak Tersedia', color: COLORS.Unavailable },
]

const PredictionMap = memo(function PredictionMap({
  data,
  month,
  provinceFilter,
  activityFilter,
  selectedDistrictId,
  selectedDistrictMeta,
  onSelect,
  isRefreshing = false,
}) {
  const getFeatureStyle = useCallback(
    (feature) => {
      const p = feature.properties || {}
      const matchProvince =
        !provinceFilter ||
        (p.province_name || '').toLowerCase() === provinceFilter.toLowerCase()
      const matchClass =
        !activityFilter ||
        activityFilter === 'All' ||
        p.predicted_label === activityFilter
      const visible = matchProvince && matchClass

      return {
        fillColor: COLORS[p.predicted_label] || COLORS.Unavailable,
        color: '#64748B',
        weight: 0.6,
        opacity: visible ? 0.75 : 0.2,
        fillOpacity: visible ? 0.85 : 0.14,
      }
    },
    [provinceFilter, activityFilter],
  )

  const getPopupFields = useCallback(
    (p) => [
      ['Provinsi', p.province_name || 'Tidak Tersedia'],
      ['Prediksi aktivitas', formatActivityLabel(p.predicted_label)],
      ['Kondisi aktual', formatActivityLabel(p.actual_label)],
      ['Skor kelas Tinggi', formatPercent(p.probability_high)],
      ['Hotspot aktual', formatNumber(p.actual_hotspot_count)],
      [
        'Basis fitur',
        p.prediction_origin === 'held_out_test_2025'
          ? 'Data Uji Terpisah 2025'
          : p.prediction_origin || 'Evaluasi Historis 2025',
      ],
    ],
    [],
  )

  const fireMarkers = useMemo(() => {
    if (!data?.features?.length) return []
    return data.features
      .map((f) => f.properties || {})
      .filter((p) => {
        if (p.predicted_label !== 'High') return false
        if (p.latitude == null || p.longitude == null) return false
        if (
          provinceFilter &&
          (p.province_name || '').toLowerCase() !== provinceFilter.toLowerCase()
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => (b.probability_high || 0) - (a.probability_high || 0))
      .slice(0, 45)
      .map((p) => ({
        district_id: p.district_id,
        district_name: p.district_name,
        latitude: p.latitude,
        longitude: p.longitude,
        size: (p.probability_high || 0) >= 0.65 ? 24 : 18,
        severe: true,
        badgeText: `Prediksi Tinggi (${formatPercent(p.probability_high)})`,
        props: p,
      }))
  }, [data, provinceFilter])

  return (
    <ChoroplethMap
      title="Peta Klasifikasi Prediksi Aktivitas Hotspot"
      subtitle={`Evaluasi historis model XGBoost · ${formatMonth(month)} 2025`}
      data={data}
      dataKey={`pred-${month}`}
      getFeatureStyle={getFeatureStyle}
      getPopupFields={getPopupFields}
      legend={LEGEND}
      legendTitle="Kategori Prediksi Aktivitas Hotspot Bulanan"
      footnote="Animasi titik api menyorot kabupaten/kota yang diprediksi beraktivitas Tinggi (≥17 titik panas). Evaluasi historis 2025, bukan peringatan darurat seketika."
      emptyMessage="Peta prediksi tidak tersedia."
      selectedDistrictId={selectedDistrictId}
      selectedDistrictMeta={selectedDistrictMeta}
      onSelect={onSelect}
      isRefreshing={isRefreshing}
      fireMarkers={fireMarkers}
    />
  )
})

export default PredictionMap
