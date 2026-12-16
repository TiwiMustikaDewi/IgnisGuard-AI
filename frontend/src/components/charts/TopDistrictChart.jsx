import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function TopDistrictChart({
  data = [],
  year,
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">
        Top 10 Hotspot Regions
      </h2>

      <p className="mt-1 text-xs text-muted">
        Ranked by recorded hotspot detections in {year}
      </p>

      <div className="mt-6 h-[400px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{
              top: 5,
              right: 20,
              left: 15,
              bottom: 5,
            }}
          >
            <CartesianGrid
              stroke="#334155"
              strokeDasharray="3 3"
              horizontal={false}
            />

            <XAxis
              type="number"
              stroke="#94A3B8"
              fontSize={11}
            />

            <YAxis
              type="category"
              dataKey="district_name"
              width={115}
              stroke="#94A3B8"
              fontSize={11}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: '#172033',
                border: '1px solid #334155',
                borderRadius: '8px',
              }}
              formatter={(value) => [
                Number(value).toLocaleString(),
                'Hotspot detections',
              ]}
            />

            <Bar
              dataKey="hotspot_count"
              fill="#F97316"
              radius={[0, 5, 5, 0]}
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-muted">
        Absolute detection counts, not area-normalized
        wildfire risk.
      </p>
    </div>
  );
}