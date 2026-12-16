import CountUpText from './CountUpText'

const FEATURED_THEMES = {
  danger: {
    border: 'border-[#DC2626]/25',
    bg: 'bg-gradient-to-br from-[#FEF2F2] via-white to-[#FFF7ED]',
    pill: 'bg-[#DC2626] text-white',
    dot: '#DC2626',
  },
  ember: {
    border: 'border-[#EA580C]/25',
    bg: 'bg-gradient-to-br from-[#FFF7ED] via-white to-[#FFFBEB]',
    pill: 'bg-[#EA580C] text-white',
    dot: '#EA580C',
  },
  indigo: {
    border: 'border-[#4F46E5]/25',
    bg: 'bg-gradient-to-br from-[#EEF2FF] via-white to-[#F0F9FF]',
    pill: 'bg-[#4F46E5] text-white',
    dot: '#4F46E5',
  },
}

export default function StatCard({
  title,
  value,
  description,
  accent = '#EA580C',
  badge,
  variant = 'default',
  featuredTone = 'ember',
  progress,
}) {
  const isFeatured = variant === 'featured'
  const theme = FEATURED_THEMES[featuredTone] || FEATURED_THEMES.ember

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isFeatured
          ? `${theme.border} ${theme.bg} shadow-[0_10px_24px_-12px_rgba(234,88,12,0.22)]`
          : 'border-slate-200 bg-white shadow-[0_8px_22px_-12px_rgba(15,23,42,0.08)]'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#475569] sm:text-[13px]">
            {title}
          </p>
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: isFeatured ? theme.dot : accent }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
          <h3 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-[28px]">
            <CountUpText value={value} />
          </h3>
          {badge && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isFeatured
                  ? theme.pill
                  : 'border border-slate-200 bg-slate-50 text-[#0F172A]'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3.5">
        {typeof progress === 'number' && (
          <div className="mb-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.min(100, Math.max(4, progress))}%`,
                background: isFeatured ? theme.dot : accent,
              }}
            />
          </div>
        )}

        {description && (
          <p className="text-xs leading-relaxed text-[#475569]">
            {description}
          </p>
        )}
      </div>
    </div>
  )
}
