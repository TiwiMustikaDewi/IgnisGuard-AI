import { useId } from 'react'

export default function SpatialRadarGauge({
  value = 0,
  max = 100,
  label = 'Indeks Telemetry',
  valueText = '0%',
  sublabel = '',
  tone = 'ember',
  surface = 'dark',
  size = 148,
}) {
  const uid = useId().replace(/:/g, '')
  const ratio = Math.max(0, Math.min(1, max > 0 ? value / max : 0))

  const r = 56
  const cx = 75
  const cy = 74
  const startAngle = -210
  const sweepAngle = 240
  const endAngle = startAngle + sweepAngle
  const activeEnd = startAngle + sweepAngle * ratio

  const toXY = (deg, radius = r) => {
    const rad = (deg * Math.PI) / 180
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    }
  }

  const describeArc = (a1, a2, radius = r) => {
    const p1 = toXY(a1, radius)
    const p2 = toXY(a2, radius)
    const largeArc = a2 - a1 > 180 ? 1 : 0
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
  }

  const knob = toXY(activeEnd, r)
  const paletteMap = {
    ember: { start: '#FBBF24', mid: '#EA580C', end: '#DC2626', glow: 'rgba(234, 88, 12, 0.28)' },
    forest: { start: '#4ADE80', mid: '#16A34A', end: '#15803D', glow: 'rgba(22, 163, 74, 0.25)' },
    sky: { start: '#38BDF8', mid: '#0284C7', end: '#0369A1', glow: 'rgba(2, 132, 199, 0.25)' },
    indigo: { start: '#818CF8', mid: '#4F46E5', end: '#4338CA', glow: 'rgba(79, 70, 229, 0.25)' },
  }
  const palette = paletteMap[tone] || paletteMap.ember
  const isDark = surface !== 'force-light'

  return (
    <div
      className={`${isDark ? 'well-3d-dark' : 'well-3d'} relative flex flex-col items-center justify-center px-3 py-3 text-center`}
      style={{ minWidth: size + 20 }}
    >
      <svg
        width={size}
        height={Math.round(size * 0.84)}
        viewBox="0 0 150 128"
        className="overflow-visible"
        aria-label={`${label}: ${valueText}`}
      >
        <defs>
          <linearGradient id={`grad-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.start} />
            <stop offset="55%" stopColor={palette.mid} />
            <stop offset="100%" stopColor={palette.end} />
          </linearGradient>
        </defs>

        <path
          d={describeArc(startAngle, endAngle, r + 8)}
          fill="none"
          stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'}
          strokeWidth="2"
          strokeDasharray="3 5"
          strokeLinecap="round"
        />

        <path
          d={describeArc(startAngle, endAngle)}
          fill="none"
          stroke={isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0'}
          strokeWidth="11"
          strokeLinecap="round"
        />

        {ratio > 0.005 && (
          <path
            d={describeArc(startAngle, activeEnd)}
            fill="none"
            stroke={`url(#grad-${uid})`}
            strokeWidth="10"
            strokeLinecap="round"
          />
        )}

        <circle
          cx={knob.x}
          cy={knob.y}
          r="5"
          fill="#FFFFFF"
          stroke={palette.mid}
          strokeWidth="2.5"
        />

        <text
          x={cx}
          y="70"
          textAnchor="middle"
          fill={isDark ? '#FFFFFF' : '#0F172A'}
          fontSize="20"
          fontWeight="800"
          className="tabular-nums"
        >
          {valueText}
        </text>
        <text
          x={cx}
          y="88"
          textAnchor="middle"
          fill={isDark ? '#CBD5E1' : '#475569'}
          fontSize="9.5"
          fontWeight="600"
        >
          {label}
        </text>
      </svg>

      {sublabel && (
        <p className={`mt-0.5 text-[11px] font-medium ${isDark ? 'text-slate-200' : 'text-[#475569]'}`}>
          {sublabel}
        </p>
      )}
    </div>
  )
}
