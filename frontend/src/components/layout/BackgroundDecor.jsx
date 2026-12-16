export default function BackgroundDecor() {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Kabut warna transparan lembut untuk kedalaman latar belakang putih bersih */}
      <div
        className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{ background: 'rgba(234, 88, 12, 0.045)' }}
      />
      <div
        className="absolute -right-24 top-10 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{ background: 'rgba(2, 132, 199, 0.045)' }}
      />
      <div
        className="absolute bottom-[-120px] left-1/3 h-[360px] w-[500px] rounded-full blur-3xl"
        style={{ background: 'rgba(245, 158, 11, 0.035)' }}
      />

      {/* Kontur garis topografi transparan super halus */}
      <svg
        className="absolute -right-12 -top-8 h-[520px] w-[560px] text-[#0F172A] opacity-[0.025]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <path
          d="M420 40C510 85 575 180 560 285C545 390 445 480 330 495C215 510 120 440 95 335C70 230 135 120 240 65C315 26 365 14 420 40Z"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path
          d="M410 85C485 122 535 198 522 282C510 366 430 436 335 450C240 462 162 405 142 320C122 236 175 148 260 105C322 73 364 64 410 85Z"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>

      {/* Siluet bara / daun transparan super halus di kiri bawah */}
      <svg
        className="absolute -bottom-10 -left-10 h-[340px] w-[340px] text-[#EA580C] opacity-[0.028]"
        viewBox="0 0 240 240"
        fill="none"
      >
        <path
          d="M128 24C144 68 188 84 188 138C188 182 154 214 114 214C74 214 44 182 44 142C44 96 86 64 128 24Z"
          fill="currentColor"
        />
      </svg>
    </div>
  )
}
