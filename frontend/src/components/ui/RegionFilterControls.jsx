import { useMemo } from 'react'
import useAnalyticalContext from '../../hooks/useAnalyticalContext'
import { formatMonth } from '../../utils/formatters'
import FilterDropdown from './FilterDropdown'

const YEARS = Array.from({ length: 8 }, (_, idx) => 2025 - idx)
const MONTHS = Array.from({ length: 12 }, (_, idx) => idx + 1)

export default function RegionFilterControls({
  showYear = false,
  yearLocked2025 = false,
  showMonth = false,
  monthRequired = false,
  showProvince = true,
  showDistrict = true,
  showActivityClass = false,
  showPriority = false,
  onResetExtra,
}) {
  const {
    year,
    month,
    effectivePredictionMonth,
    province,
    districtId,
    activityClass,
    mitigationPriority,
    provinces,
    filteredDistricts,
    setYear,
    setMonth,
    setProvince,
    selectDistrict,
    setActivityClass,
    setMitigationPriority,
    resetFilters,
  } = useAnalyticalContext()

  const activeMonthValue = monthRequired ? effectivePredictionMonth : (month ?? '')

  const yearOptions = useMemo(
    () =>
      YEARS.map((y) => ({
        value: y,
        label: `Tahun ${y}`,
        sublabel: y === 2018 ? 'Arsip mulai April 2018' : 'Arsip lengkap 12 bulan',
        isDefault: y === 2025,
      })),
    [],
  )

  const monthOptions = useMemo(() => {
    const base = monthRequired
      ? []
      : [
          {
            value: '',
            label: 'Semua Bulan',
            sublabel: 'Rekap sepanjang tahun terpilih',
            isDefault: true,
          },
        ]
    return [
      ...base,
      ...MONTHS.map((m) => ({
        value: m,
        label: `${formatMonth(m)}${yearLocked2025 ? ' 2025' : ''}`,
        isDefault: monthRequired ? m === 9 : false,
      })),
    ]
  }, [monthRequired, yearLocked2025])

  const provinceOptions = useMemo(
    () => [
      {
        value: '',
        label: 'Semua Provinsi (38)',
        sublabel: 'Seluruh Indonesia',
        isDefault: true,
      },
      ...provinces.map((prov) => ({
        value: prov,
        label: prov,
      })),
    ],
    [provinces],
  )

  const districtOptions = useMemo(
    () => [
      {
        value: '',
        label: `Semua Kab/Kota (${filteredDistricts.length || 519})`,
        sublabel: province ? `Dalam provinsi ${province}` : 'Seluruh unit wilayah',
        isDefault: true,
      },
      ...filteredDistricts.map((d) => ({
        value: d.district_id,
        label: d.district_name,
        sublabel: d.province_name || 'Tanpa padanan BPS',
      })),
    ],
    [filteredDistricts, province],
  )

  const activityOptions = useMemo(
    () => [
      { value: 'All', label: 'Semua Kelas Aktivitas', isDefault: true },
      { value: 'High', label: 'Tinggi (≥ 17 hotspot)' },
      { value: 'Moderate', label: 'Sedang (2–16 hotspot)' },
      { value: 'Low', label: 'Rendah (0–1 hotspot)' },
    ],
    [],
  )

  const priorityOptions = useMemo(
    () => [
      { value: 'All', label: 'Semua Prioritas', isDefault: true },
      { value: 'Critical', label: 'Kritis', sublabel: 'Koordinasi mitigasi utama' },
      { value: 'High', label: 'Tinggi', sublabel: 'Verifikasi lapangan prioritas' },
      { value: 'Moderate', label: 'Sedang', sublabel: 'Peningkatan kesiapsiagaan' },
      { value: 'Low', label: 'Rendah', sublabel: 'Pemantauan rutin' },
      { value: 'Unavailable', label: 'Data Tidak Tersedia' },
    ],
    [],
  )

  const hasFilters =
    (showYear && !yearLocked2025 && year !== 2025) ||
    (showMonth && (monthRequired ? effectivePredictionMonth !== 9 : month !== null)) ||
    Boolean(province) ||
    Boolean(districtId) ||
    (showActivityClass && activityClass !== 'All') ||
    (showPriority && mitigationPriority !== 'All')

  return (
    <div className="flex w-full flex-wrap items-center gap-2.5 xl:flex-nowrap">
      {showYear &&
        (yearLocked2025 ? (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-emerald-300">
              Periode Uji
            </span>
            <span className="font-medium text-white">Tahun 2025</span>
          </div>
        ) : (
          <FilterDropdown
            label="Tahun"
            value={year}
            options={yearOptions}
            onChange={(val) => setYear(Number(val))}
            widthClass="min-w-[130px]"
          />
        ))}

      {showMonth && (
        <FilterDropdown
          label="Bulan"
          value={activeMonthValue}
          options={monthOptions}
          onChange={(val) => setMonth(val === '' ? null : Number(val))}
          widthClass="min-w-[170px]"
        />
      )}

      {showProvince && (
        <FilterDropdown
          label="Provinsi"
          value={province || ''}
          options={provinceOptions}
          onChange={(val) => setProvince(val || null)}
          searchable
          searchPlaceholder="Ketik nama provinsi..."
          widthClass="min-w-[205px]"
        />
      )}

      {showDistrict && (
        <FilterDropdown
          label="Kabupaten / Kota"
          value={districtId || ''}
          options={districtOptions}
          onChange={(val) => selectDistrict(val || null)}
          searchable
          searchPlaceholder="Ketik nama kab/kota..."
          widthClass="min-w-[225px]"
        />
      )}

      {showActivityClass && (
        <FilterDropdown
          label="Kelas Aktivitas"
          value={activityClass}
          options={activityOptions}
          onChange={(val) => setActivityClass(val)}
          widthClass="min-w-[185px]"
        />
      )}

      {showPriority && (
        <FilterDropdown
          label="Prioritas Mitigasi"
          value={mitigationPriority}
          options={priorityOptions}
          onChange={(val) => setMitigationPriority(val)}
          widthClass="min-w-[185px]"
        />
      )}

      {hasFilters && (
        <button
          type="button"
          onClick={() => {
            resetFilters()
            onResetExtra?.()
          }}
          className="btn-3d-primary ml-auto shrink-0 self-center px-4 py-2 text-xs font-medium"
        >
          Atur Ulang Filter
        </button>
      )}
    </div>
  )
}
