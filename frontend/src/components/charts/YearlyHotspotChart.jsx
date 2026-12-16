import { memo, useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts'

const YearlyHotspotChart = memo(function YearlyHotspotChart({
  data = [],
  selectedYear,
  onSelectYear,
  bare = false,
}) {
  const peak = useMemo(() => {
    if (!data.length) return null
    return [...data].sort((a, b) => (b.hotspot_count || 0) - (a.hotspot_count || 0))[0]
  }, [data])

  const meanVal = useMemo(() => {
    if (!data.length) return null
    const sum = data.reduce((acc, item) => acc + (item.hotspot_count || 0), 0)
    return Math.round(sum / data.length)
  }, [data])

  return (
    <div className={bare ? 'min-w-0' : 'card-3d-ceramic min-w-0 p-5'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            Hotspot Tertinggi Tiap Tahun (2018–2025)
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Klik batang tahun untuk berpindah periode · Merah menandai tahun lonjakan terparah
          </p>
        </div>
        {peak && (
          <span className="rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-[11px] font-bold text-[#B91C1C]">
            Terburuk: {peak.year} ({Number(peak.hotspot_count).toLocaleString('id-ID')})
          </span>
        )}
      </div>

      <div className="mt-4 h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" stroke="#475569" fontSize={12} />
            <YAxis
              stroke="#475569"
              fontSize={12}
              tickFormatter={(value) =>
                value >= 1000 ? `${Math.round(value / 1000)} rb` : String(value)
              }
            />
            {meanVal != null && (
              <ReferenceLine
                y={meanVal}
                stroke="#64748B"
                strokeDasharray="4 4"
                label={{
                  value: `Rata-rata ${(meanVal / 1000).toFixed(0)} rb`,
                  position: 'insideTopRight',
                  fill: '#475569',
                  fontSize: 10,
                }}
              />
            )}
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                color: '#0F172A',
                boxShadow: '0 10px 24px rgba(15,23,42,0.1)',
              }}
              formatter={(value) => [
                Number(value).toLocaleString('id-ID'),
                'Deteksi titik panas',
              ]}
            />
            <Bar
              dataKey="hotspot_count"
              radius={[8, 8, 0, 0]}
              isAnimationActive={false}
              className={onSelectYear ? 'cursor-pointer' : ''}
              onClick={(entry) => {
                if (onSelectYear && entry?.year) {
                  onSelectYear(Number(entry.year))
                }
              }}
            >
              {data.map((item) => {
                const isWorst = peak && item.year === peak.year
                const isSelected = Number(selectedYear) === Number(item.year)
                const isSevereElNino = item.year === 2023 || item.year === 2019
                let fill = '#0284C7'
                if (isWorst) fill = '#DC2626'
                else if (isSevereElNino) fill = '#EA580C'
                else if (isSelected) fill = '#F59E0B'
                return (
                  <Cell
                    key={item.year}
                    fill={fill}
                    stroke={isSelected ? '#0F172A' : 'none'}
                    strokeWidth={isSelected ? 2 : 0}
                  />
                )
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span>
          <strong className="text-[#DC2626]">Merah:</strong> Tahun terburuk ·{' '}
          <strong className="text-[#EA580C]">Oranye:</strong> Lonjakan kemarau El Niño ·{' '}
          <strong className="text-[#0284C7]">Biru:</strong> Tahun relatif lebih landai
        </span>
        <span>Catatan: Data 2018 mencakup Apr–Des.</span>
      </div>
    </div>
  )
})

export default YearlyHotspotChart
