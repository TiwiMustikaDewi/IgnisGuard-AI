const ACCENT_CLASSES = {
  ember: 'title-accent-ember',
  danger: 'title-accent-danger',
  sky: 'title-accent-sky',
  indigo: 'title-accent-indigo',
}

export default function PageHeader({
  eyebrow,
  title,
  accentText,
  highlightText,
  accentTone = 'ember',
  description,
  tabs,
  children,
}) {
  const coloredPart = accentText || highlightText
  const accentClass = ACCENT_CLASSES[accentTone] || ACCENT_CLASSES.ember

  return (
    <div className="glass-bento relative p-5 sm:px-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-orange-400/90">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
              {eyebrow}
            </span>
          )}
          <h2
            className={`${
              eyebrow ? 'mt-1' : ''
            } text-[20px] font-semibold tracking-[-0.015em] text-white sm:text-[23px]`}
          >
            {coloredPart ? (
              <>
                {title}{' '}
                <span className={`${accentClass} ml-0.5`}>{coloredPart}</span>
              </>
            ) : (
              title
            )}
          </h2>
          {description && (
            <p className="mt-1 max-w-3xl text-[13px] font-normal leading-relaxed text-zinc-400">
              {description}
            </p>
          )}
        </div>

        {tabs && <div className="shrink-0">{tabs}</div>}
      </div>

      {children && (
        <div className="mt-4 border-t border-white/8 pt-4">
          {children}
        </div>
      )}
    </div>
  )
}
