export default function ErrorState({ message, onRetry }) {
  return (
    <div className="glass-bento flex min-h-56 flex-col items-center justify-center gap-2.5 border-red-500/30 p-6 text-center">
      <h3 className="text-[15px] font-semibold text-white">Gagal Memuat Data</h3>
      <p className="max-w-md text-[13px] font-normal text-zinc-400">
        {message || 'Periksa koneksi server backend FastAPI IgnisGuard AI.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-3d-primary mt-2 px-4 py-1.5 text-xs font-medium"
        >
          Muat Ulang
        </button>
      )}
    </div>
  )
}
