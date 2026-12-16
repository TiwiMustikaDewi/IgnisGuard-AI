import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'May', 'Jun', 'Jul', 'Aug',
  'Sep', 'Oct', 'Nov', 'Dec',
];

export default function MonthlyHotspotChart({
  data = [],
  year,
}) {
  const chartData = data.map((item) => ({
    ...item,
    monthName: MONTHS[item.month - 1],
  }));

  const maximum = Math.max(
    0,
    ...chartData.map((item) => item.hotspot_count ?? 0)
  );

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">
        Monthly Hotspot Activity
      </h2>

      <p className="mt-1 text-xs text-muted">
        Monthly distribution of detections in {year}
      </p>

      <div className="mt-6 h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid
              stroke="#334155"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="monthName"
              stroke="#94A3B8"
              fontSize={11}
            />

            <YAxis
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
              radius={[5, 5, 0, 0]}
            >
              {chartData.map((item) => (
                <Cell
                  key={item.month}
                  fill={
                    item.hotspot_count === maximum
                      ? '#EF4444'
                      : '#F97316'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-3 text-xs text-muted">
        Red indicates the highest recorded monthly count.
        Missing archive months are not treated as zero.
      </p>
    </div>
  );
}