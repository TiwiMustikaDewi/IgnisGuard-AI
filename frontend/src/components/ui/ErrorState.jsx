export default function ErrorState({ message, onRetry }) {
  return (
    <div className="ios-card flex min-h-60 flex-col items-center justify-center gap-3 border-[#FCA5A5] p-6 text-center">
      <h3 className="font-semibold text-[#0F172A]">Gagal Memuat Data</h3>
      <p className="max-w-md text-sm text-[#475569]">
        {message || 'Periksa koneksi server backend FastAPI pada port 8000.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-full bg-[#143326] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B5E3F]"
        >
          Muat Ulang
        </button>
      )}
    </div>
  )
}
