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
    <div className={bare ? 'min-w-0' : 'glass-bento min-w-0 p-5'}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-white">
            Tren Tahunan Titik Panas (2018–2025)
          </h3>
          <p className="mt-0.5 text-[12.5px] font-normal text-zinc-400">
            Klik batang tahun untuk berpindah periode analisis
          </p>
        </div>
        {peak && (
          <span className="rounded-full border border-red-500/30 bg-red-500/12 px-3 py-1 text-[11px] font-medium text-red-300">
            Puncak {peak.year}: {Number(peak.hotspot_count).toLocaleString('id-ID')}
          </span>
        )}
      </div>

      <div className="mt-4 h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="year" stroke="#A1A1AA" fontSize={11.5} tickLine={false} axisLine={false} />
            <YAxis
              stroke="#A1A1AA"
              fontSize={11.5}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value) =>
                value >= 1000 ? `${Math.round(value / 1000)} rb` : String(value)
              }
            />
            {meanVal != null && (
              <ReferenceLine
                y={meanVal}
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="4 4"
                label={{
                  value: `Rata-rata ${(meanVal / 1000).toFixed(0)} rb`,
                  position: 'insideTopRight',
                  fill: '#A1A1AA',
                  fontSize: 10.5,
                }}
              />
            )}
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              contentStyle={{
                backgroundColor: 'rgba(15, 18, 26, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '12px',
                color: '#F4F4F5',
                boxShadow: '0 16px 32px rgba(0,0,0,0.65)',
              }}
              itemStyle={{ color: '#FB923C' }}
              formatter={(value) => [
                Number(value).toLocaleString('id-ID'),
                'Titik panas',
              ]}
            />
            <Bar
              dataKey="hotspot_count"
              radius={[7, 7, 0, 0]}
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
                let fill = '#334155'
                if (isWorst) fill = '#EF4444'
                else if (isSevereElNino) fill = '#F97316'
                else if (isSelected) fill = '#FB923C'
                return (
                  <Cell
                    key={item.year}
                    fill={fill}
                    stroke={isSelected ? '#FFFFFF' : 'none'}
                    strokeWidth={isSelected ? 1.5 : 0}
                  />
                )
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
})

export default YearlyHotspotChart
