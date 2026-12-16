import {
  activityColors,
  priorityColors,
  formatActivityLabel,
  formatPriorityLabel,
} from '../../utils/formatters'

export default function StatusBadge({ value, variant = 'activity' }) {
  const palette = variant === 'priority' ? priorityColors : activityColors
  const raw = value || 'Unavailable'
  const color = palette[raw] || palette.Unavailable
  const label =
    variant === 'priority'
      ? formatPriorityLabel(raw)
      : formatActivityLabel(raw)

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium"
      style={{
        color: '#F4F4F5',
        borderColor: `${color}55`,
        backgroundColor: `${color}22`,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}
