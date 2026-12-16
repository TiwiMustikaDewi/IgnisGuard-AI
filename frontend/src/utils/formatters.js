export function formatNumber(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Tidak Tersedia'
  }

  return new Intl.NumberFormat('id-ID').format(Number(value))
}

export function formatCompact(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Tidak Tersedia'
  }

  const num = Number(value)
  if (Math.abs(num) >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(2).replace('.', ',')} M`
  }
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(2).replace('.', ',')} Jt`
  }
  if (Math.abs(num) >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace('.', ',')} Rb`
  }
  return new Intl.NumberFormat('id-ID').format(num)
}

export function formatPercent(value, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Tidak Tersedia'
  }

  return `${(Number(value) * 100).toFixed(digits).replace('.', ',')}%`
}

export function formatShare(value, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Tidak Tersedia'
  }

  return `${Number(value).toFixed(digits).replace('.', ',')}%`
}

export function formatDecimal(value, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'Tidak Tersedia'
  }

  return Number(value).toFixed(digits).replace('.', ',')
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

export function formatMonth(month) {
  const num = Number(month)
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    return 'Semua Bulan'
  }
  return MONTHS_ID[num - 1]
}

export function formatShortMonth(month) {
  const num = Number(month)
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    return ''
  }
  return SHORT_MONTHS_ID[num - 1]
}

export const activityColors = {
  Low: '#16A34A',
  Moderate: '#F59E0B',
  High: '#DC2626',
  Unavailable: '#64748B',
}

export const priorityColors = {
  Low: '#16A34A',
  Moderate: '#F59E0B',
  High: '#EA580C',
  Critical: '#DC2626',
  Unavailable: '#64748B',
}

const ACTIVITY_LABELS_ID = {
  Low: 'Rendah',
  Moderate: 'Sedang',
  High: 'Tinggi',
  Unavailable: 'Tidak Tersedia',
}

const PRIORITY_LABELS_ID = {
  Low: 'Rendah',
  Moderate: 'Sedang',
  High: 'Tinggi',
  Critical: 'Kritis',
  Unavailable: 'Tidak Tersedia',
}

export function formatActivityLabel(value) {
  return ACTIVITY_LABELS_ID[value] || value || 'Tidak Tersedia'
}

export function formatPriorityLabel(value) {
  return PRIORITY_LABELS_ID[value] || value || 'Tidak Tersedia'
}

const ISLAND_BY_PROVINCE = {
  ACEH: 'Sumatera',
  'SUMATERA UTARA': 'Sumatera',
  'SUMATERA BARAT': 'Sumatera',
  RIAU: 'Sumatera',
  JAMBI: 'Sumatera',
  'SUMATERA SELATAN': 'Sumatera',
  BENGKULU: 'Sumatera',
  LAMPUNG: 'Sumatera',
  'KEPULAUAN BANGKA BELITUNG': 'Sumatera',
  'KEPULAUAN RIAU': 'Sumatera',
  'DKI JAKARTA': 'Jawa',
  'JAWA BARAT': 'Jawa',
  'JAWA TENGAH': 'Jawa',
  'DI YOGYAKARTA': 'Jawa',
  'DAERAH ISTIMEWA YOGYAKARTA': 'Jawa',
  'JAWA TIMUR': 'Jawa',
  BANTEN: 'Jawa',
  BALI: 'Bali & Nusa Tenggara',
  'NUSA TENGGARA BARAT': 'Bali & Nusa Tenggara',
  'NUSA TENGGARA TIMUR': 'Bali & Nusa Tenggara',
  'KALIMANTAN BARAT': 'Kalimantan',
  'KALIMANTAN TENGAH': 'Kalimantan',
  'KALIMANTAN SELATAN': 'Kalimantan',
  'KALIMANTAN TIMUR': 'Kalimantan',
  'KALIMANTAN UTARA': 'Kalimantan',
  'SULAWESI UTARA': 'Sulawesi',
  'SULAWESI TENGAH': 'Sulawesi',
  'SULAWESI SELATAN': 'Sulawesi',
  'SULAWESI TENGGARA': 'Sulawesi',
  GORONTALO: 'Sulawesi',
  'SULAWESI BARAT': 'Sulawesi',
  MALUKU: 'Maluku',
  'MALUKU UTARA': 'Maluku',
  PAPUA: 'Papua',
  'PAPUA BARAT': 'Papua',
  'PAPUA SELATAN': 'Papua',
  'PAPUA TENGAH': 'Papua',
  'PAPUA PEGUNUNGAN': 'Papua',
  'PAPUA BARAT DAYA': 'Papua',
}

export function provinceToIsland(provinceName) {
  if (!provinceName) return 'Non-Administratif'
  const key = String(provinceName).trim().toUpperCase()
  return ISLAND_BY_PROVINCE[key] || 'Non-Administratif'
}
