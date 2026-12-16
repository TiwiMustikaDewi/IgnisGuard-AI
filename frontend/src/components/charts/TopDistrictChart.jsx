import { memo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'

const TopDistrictChart = memo(function TopDistrictChart({
  data = [],
  year,
  selectedDistrictId,
  onSelectDistrict,
}) {
  return (
    <div className="card-3d-ceramic min-w-0 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
            10 Kabupaten/Kota dengan Titik Panas Terbanyak ({year})
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Peringkat absolut satelit VIIRS · Klik batang grafik untuk memantau wilayah tersebut
          </p>
        </div>
      </div>

      <div className="mt-4 h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
          >
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" stroke="#475569" fontSize={11} />
            <YAxis
              type="category"
              dataKey="district_name"
              width={138}
              stroke="#0F172A"
              fontSize={11}
            />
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
              radius={[0, 8, 8, 0]}
              barSize={20}
              isAnimationActive={false}
              className={onSelectDistrict ? 'cursor-pointer' : ''}
              onClick={(entry) => {
                if (onSelectDistrict && entry?.district_id) {
                  onSelectDistrict(entry)
                }
              }}
            >
              {data.map((item, idx) => {
                const isSelected = selectedDistrictId === item.district_id
                const fill = isSelected
                  ? '#4F46E5'
                  : idx === 0
                    ? '#DC2626'
                    : idx < 3
                      ? '#EA580C'
                      : '#F59E0B'
                return <Cell key={item.district_id} fill={fill} />
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-[#475569]">
        Merah/Oranye menandai 3 peringkat teratas; Ungu/Indigo menandai kabupaten/kota yang sedang Anda pilih.
      </p>
    </div>
  )
})

export default TopDistrictChart
