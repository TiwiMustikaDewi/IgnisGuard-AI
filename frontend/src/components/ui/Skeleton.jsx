export function KpiGridSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="glass-bento p-5">
          <div className="h-3.5 w-28 animate-pulse rounded bg-white/[0.07]" />
          <div className="mt-4 h-8 w-24 animate-pulse rounded bg-white/[0.1]" />
          <div className="mt-3 h-3 w-36 animate-pulse rounded bg-white/[0.05]" />
        </div>
      ))}
    </div>
  )
}

export function PanelSkeleton({ height = 320, title }) {
  return (
    <div className="glass-bento p-5">
      {title ? (
        <p className="text-sm font-medium text-zinc-300">{title}</p>
      ) : (
        <div className="h-5 w-48 animate-pulse rounded bg-white/[0.08]" />
      )}
      <div className="mt-2 h-3 w-64 animate-pulse rounded bg-white/[0.05]" />
      <div
        className="mt-5 w-full animate-pulse rounded-xl bg-white/[0.04]"
        style={{ height }}
      />
    </div>
  )
}

export function MapSkeleton({ title = 'Memuat lapisan peta wilayah Indonesia...' }) {
  return (
    <div className="glass-bento overflow-hidden">
      <div className="border-b border-white/8 p-4 sm:px-5">
        <div className="h-4 w-52 animate-pulse rounded bg-white/[0.08]" />
        <p className="mt-1.5 text-xs text-zinc-400">{title}</p>
      </div>
      <div className="flex h-[480px] items-center justify-center bg-[#090C13]">
        <div className="text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          <p className="mt-3 text-xs font-normal text-zinc-400">
            Menyiapkan 519 poligon batas kabupaten/kota...
          </p>
        </div>
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="glass-bento p-5">
      <div className="h-5 w-48 animate-pulse rounded bg-white/[0.08]" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }, (_, idx) => (
          <div
            key={idx}
            className="h-10 w-full animate-pulse rounded-lg bg-white/[0.04]"
          />
        ))}
      </div>
    </div>
  )
}
