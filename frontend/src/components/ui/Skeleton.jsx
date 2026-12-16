export function KpiGridSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="ios-card p-5"
        >
          <div className="h-3.5 w-28 animate-pulse rounded bg-[#ECFDF5]" />
          <div className="mt-4 h-8 w-24 animate-pulse rounded bg-[#EFF4F0]" />
          <div className="mt-3 h-3 w-36 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  )
}

export function PanelSkeleton({ height = 320, title }) {
  return (
    <div className="ios-card p-5">
      {title ? (
        <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
      ) : (
        <div className="h-5 w-48 animate-pulse rounded bg-[#ECFDF5]" />
      )}
      <div className="mt-2 h-3 w-64 animate-pulse rounded bg-[#EFF4F0]" />
      <div
        className="mt-5 w-full animate-pulse rounded-xl bg-slate-100/90"
        style={{ height }}
      />
    </div>
  )
}

export function MapSkeleton({ title = 'Memuat lapisan peta wilayah Indonesia...' }) {
  return (
    <div className="ios-card overflow-hidden">
      <div className="border-b border-slate-200/70 p-5">
        <div className="h-5 w-52 animate-pulse rounded bg-[#ECFDF5]" />
        <p className="mt-2 text-xs text-[#475569]">{title}</p>
      </div>
      <div className="flex h-[520px] items-center justify-center bg-[#EFF4F0]/80">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#1B5E3F] border-t-transparent" />
          <p className="mt-3 text-xs font-medium text-[#475569]">
            Menyiapkan 519 poligon batas kabupaten/kota...
          </p>
        </div>
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="ios-card p-6">
      <div className="h-5 w-48 animate-pulse rounded bg-[#ECFDF5]" />
      <div className="mt-5 space-y-3">
        {Array.from({ length: rows }, (_, idx) => (
          <div
            key={idx}
            className="h-10 w-full animate-pulse rounded-lg bg-slate-100/90"
          />
        ))}
      </div>
    </div>
  )
}
