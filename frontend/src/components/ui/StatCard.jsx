import CountUpText from './CountUpText'

const FEATURED_THEMES = {
  danger: {
    wrap: 'glass-bento-ember',
    pill: 'border border-red-400/35 bg-red-500/20 text-red-200',
    dot: '#EF4444',
  },
  ember: {
    wrap: 'glass-bento-ember',
    pill: 'border border-orange-400/35 bg-orange-500/20 text-orange-200',
    dot: '#F97316',
  },
  indigo: {
    wrap: 'glass-bento border-indigo-400/30',
    pill: 'border border-indigo-400/35 bg-indigo-500/20 text-indigo-200',
    dot: '#818CF8',
  },
}

export default function StatCard({
  title,
  value,
  description,
  accent = '#F97316',
  badge,
  variant = 'default',
  featuredTone = 'ember',
  progress,
}) {
  const isFeatured = variant === 'featured'
  const theme = FEATURED_THEMES[featuredTone] || FEATURED_THEMES.ember

  return (
    <div
      className={`flex h-full flex-col justify-between p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 ${
        isFeatured ? theme.wrap : 'glass-bento hover:border-white/16'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12.5px] font-medium text-zinc-400">
            {title}
          </p>
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: isFeatured ? theme.dot : accent,
              boxShadow: `0 0 10px ${isFeatured ? theme.dot : accent}80`,
            }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
          <h3 className="tabular-nums text-[26px] font-semibold tracking-[-0.03em] text-white sm:text-[30px]">
            <CountUpText value={value} />
          </h3>
          {badge && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isFeatured
                  ? theme.pill
                  : 'border border-white/10 bg-white/[0.06] text-zinc-300'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3">
        {typeof progress === 'number' && (
          <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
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
          <p className="text-[12px] font-normal leading-relaxed text-zinc-400">
            {description}
          </p>
        )}
      </div>
    </div>
  )
}
