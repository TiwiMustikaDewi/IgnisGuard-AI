import { memo, useMemo } from 'react'
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import { formatShortMonth } from '../../utils/formatters'

const MonthlyHotspotChart = memo(function MonthlyHotspotChart({
  data = [],
  year,
  selectedMonth,
  onSelectMonth,
}) {
  const chartData = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        monthName: formatShortMonth(item.month),
      })),
    [data],
  )

  const maximum = useMemo(
    () => Math.max(0, ...chartData.map((item) => item.hotspot_count ?? 0)),
    [chartData],
  )

  return (
    <div className="card-3d-ceramic min-w-0 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            Pola Musiman Bulanan Tahun {year}
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Klik bulan pada grafik untuk memfilter seluruh peta dan statistik ke bulan tersebut
          </p>
        </div>
        {selectedMonth && onSelectMonth && (
          <button
            type="button"
            onClick={() => onSelectMonth(null)}
            className="btn-3d-pill px-3 py-1 text-[11px] font-semibold"
          >
            Semua Bulan
          </button>
        )}
      </div>

      <div className="mt-4 h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="monthName" stroke="#475569" fontSize={11} />
            <YAxis stroke="#475569" fontSize={11} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '14px',
                color: '#0F172A',
                boxShadow: '0 10px 24px rgba(15,23,42,0.1)',
              }}
              formatter={(value) => [
                value == null
                  ? 'Tidak Tersedia'
                  : Number(value).toLocaleString('id-ID'),
                'Deteksi titik panas',
              ]}
            />
            <Bar
              dataKey="hotspot_count"
              radius={[8, 8, 0, 0]}
              isAnimationActive={false}
              className={onSelectMonth ? 'cursor-pointer' : ''}
              onClick={(barData) => {
                if (onSelectMonth && barData?.month) {
                  onSelectMonth(
                    selectedMonth === barData.month ? null : barData.month,
                  )
                }
              }}
            >
              {chartData.map((item) => {
                const isSelected = selectedMonth === item.month
                const isPeak = item.hotspot_count === maximum && maximum > 0
                return (
                  <Cell
                    key={item.month}
                    fill={
                      isSelected
                        ? '#EA580C'
                        : isPeak
                          ? '#DC2626'
                          : '#0284C7'
                    }
                    fillOpacity={selectedMonth && !isSelected ? 0.32 : 0.88}
                  />
                )
              })}
            </Bar>
            <Line
              type="monotone"
              dataKey="hotspot_count"
              stroke="#0F172A"
              strokeWidth={2}
              dot={{ r: 2.5, fill: '#0F172A' }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-[#475569]">
        <strong className="text-[#DC2626]">Merah:</strong> Bulan puncak aktivitas tahun {year} ·{' '}
        <strong className="text-[#EA580C]">Oranye:</strong> Bulan terpilih ·{' '}
        <strong className="text-[#0284C7]">Biru:</strong> Bulan lain (arsip kosong tidak dianggap nol).
      </p>
    </div>
  )
})

export default MonthlyHotspotChart
