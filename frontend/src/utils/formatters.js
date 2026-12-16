
export function formatNumber(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'N/A'
  }

  return new Intl.NumberFormat('en-US').format(
    Number(value)
  )
}

export function formatCompact(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'N/A'
  }

  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

export function formatPercent(value, digits = 2) {
  if (value == null || !Number.isFinite(Number(value))) {
    return 'N/A'
  }

  return `${(Number(value) * 100).toFixed(digits)}%`
}

export function formatMonth(month) {
  return new Date(2025, month - 1, 1)
    .toLocaleString('en-US', {
      month: 'long',
    })
}

export const activityColors = {
  Low: '#22C55E',
  Moderate: '#EAB308',
  High: '#EF4444',
  Critical: '#B91C1C',
  Unavailable: '#64748B',
}
