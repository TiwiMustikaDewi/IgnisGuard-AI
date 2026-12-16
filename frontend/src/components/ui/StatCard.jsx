
export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
  color = '#F97316',
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">
          {title}
        </p>

        {Icon && (
          <div
            className="rounded-lg p-2"
            style={{ backgroundColor: `${color}18` }}
          >
            <Icon size={20} color={color} />
          </div>
        )}
      </div>

      <h3 className="mt-3 text-3xl font-bold tracking-tight">
        {value}
      </h3>

      {description && (
        <p className="mt-2 text-xs leading-relaxed text-muted">
          {description}
        </p>
      )}
    </div>
  )
}
