import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function YearlyHotspotChart({ data = [] }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">
        Historical Hotspot Trend
      </h2>

      <p className="mt-1 text-xs text-muted">
        NASA FIRMS satellite detections, 2018–2025
      </p>

      <div className="mt-6 h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient
                id="hotspotGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor="#F97316"
                  stopOpacity={0.4}
                />

                <stop
                  offset="95%"
                  stopColor="#F97316"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="#334155"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="year"
              stroke="#94A3B8"
              fontSize={12}
            />

            <YAxis
              stroke="#94A3B8"
              fontSize={12}
              tickFormatter={(value) => `${value / 1000}k`}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: '#172033',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#FFFFFF',
              }}
              formatter={(value) => [
                Number(value).toLocaleString(),
                'Hotspot detections',
              ]}
            />

            <Area
              type="monotone"
              dataKey="hotspot_count"
              stroke="#F97316"
              strokeWidth={3}
              fill="url(#hotspotGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-muted">
        Note: 2018 contains April–December observations only.
      </p>
    </div>
  );
}