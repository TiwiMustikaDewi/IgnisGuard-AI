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
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
      style={{
        color,
        borderColor: `${color}40`,
        backgroundColor: `${color}12`,
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}
