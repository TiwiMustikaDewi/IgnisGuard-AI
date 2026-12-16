import HighlighterWipe from './HighlighterWipe'

export default function PageHeader({
  title,
  highlightText,
  description,
  tabs,
  children,
}) {
  return (
    <section className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl md:text-[26px] md:leading-snug">
            {highlightText ? (
              <>
                {title}{' '}
                <HighlighterWipe tone="amber">{highlightText}</HighlighterWipe>
              </>
            ) : (
              title
            )}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-4xl text-xs leading-relaxed text-[#475569] sm:text-sm">
              {description}
            </p>
          )}
        </div>

        {tabs && <div className="shrink-0">{tabs}</div>}
      </div>

      {children && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          {children}
        </div>
      )}
    </section>
  )
}
