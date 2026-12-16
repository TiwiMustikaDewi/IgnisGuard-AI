import { memo, useCallback } from 'react'
import ChoroplethMap from './ChoroplethMap'
import {
  formatActivityLabel,
  formatMonth,
  formatNumber,
  formatPriorityLabel,
} from '../../utils/formatters'

const COLORS = {
  Low: '#16A34A',
  Moderate: '#F59E0B',
  High: '#EA580C',
  Critical: '#DC2626',
  Unavailable: '#94A3B8',
}

const LEGEND = [
  { label: 'Kritis', color: COLORS.Critical },
  { label: 'Tinggi', color: COLORS.High },
  { label: 'Sedang', color: COLORS.Moderate },
  { label: 'Rendah', color: COLORS.Low },
  { label: 'Data Tidak Tersedia', color: COLORS.Unavailable },
]

const MitigationMap = memo(function MitigationMap({
  data,
  month,
  priorityFilter,
  provinceFilter,
  selectedDistrictId,
  selectedDistrictMeta,
  onSelect,
  isRefreshing = false,
}) {
  const getFeatureStyle = useCallback(
    (feature) => {
      const p = feature.properties || {}
      const value = p.mitigation_priority
      const matchPriority =
        !priorityFilter || priorityFilter === 'All' || value === priorityFilter
      const matchProvince =
        !provinceFilter ||
        (p.province_name || '').toLowerCase() === provinceFilter.toLowerCase()
      const visible = matchPriority && matchProvince

      return {
        fillColor: COLORS[value] || COLORS.Unavailable,
        color: '#64748B',
        weight: 0.6,
        opacity: visible ? 0.78 : 0.2,
        fillOpacity: visible ? 0.88 : 0.12,
      }
    },
    [priorityFilter, provinceFilter],
  )

  const getPopupFields = useCallback(
    (p) => [
      ['Provinsi', p.province_name || 'Tidak Tersedia'],
      ['Prediksi aktivitas', formatActivityLabel(p.predicted_label)],
      ['Kelas demografi', formatActivityLabel(p.demographic_class)],
      ['Prioritas mitigasi', formatPriorityLabel(p.mitigation_priority)],
      [
        'Penduduk rentan',
        p.vulnerable_population == null
          ? 'Tidak Tersedia'
          : formatNumber(p.vulnerable_population),
      ],
      ['Tindakan disarankan', p.recommended_action],
    ],
    [],
  )

  return (
    <ChoroplethMap
      title="Peta Prioritas Mitigasi Nasional"
      subtitle={`${formatMonth(month)} 2025 · Pendukung keputusan berbasis prediksi aktivitas & kerentanan penduduk`}
      data={data}
      dataKey={`mitigation-${month}`}
      getFeatureStyle={getFeatureStyle}
      getPopupFields={getPopupFields}
      legend={LEGEND}
      legendTitle="Tingkat Prioritas Mitigasi"
      footnote="Prioritas mitigasi memadukan prediksi aktivitas hotspot XGBoost dengan tertil penduduk rentan nasional. Wilayah tanpa data BPS tetap ditandai Data Tidak Tersedia."
      emptyMessage="Peta prioritas mitigasi tidak tersedia."
      selectedDistrictId={selectedDistrictId}
      selectedDistrictMeta={selectedDistrictMeta}
      onSelect={onSelect}
      isRefreshing={isRefreshing}
    />
  )
})

export default MitigationMap
