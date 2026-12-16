import {
  BrainCircuit,
  Target,
  Radar,
  ChartNoAxesCombined,
  ShieldCheck,
  AlertTriangle,
  Info,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts';

import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import LoadingState from '../components/ui/LoadingState';
import ErrorState from '../components/ui/ErrorState';

import useApi from '../hooks/useApi';

import {
  formatNumber,
  formatPercent,
} from '../utils/formatters';

const TOOLTIP_STYLE = {
  backgroundColor: '#172033',
  border: '1px solid #334155',
  borderRadius: '8px',
  color: '#FFFFFF',
};

const MODEL_NAMES = {
  persistence_baseline: 'Persistence',
  persistence: 'Persistence',
  logistic_regression: 'Logistic Regression',
  random_forest: 'Random Forest',
  xgboost: 'XGBoost',
};

function modelName(value) {
  return MODEL_NAMES[value] || value || 'Unknown';
}

function percentage(value) {
  return value == null
    ? 'Unavailable'
    : formatPercent(value);
}

function ChartPanel({
  title,
  description,
  children,
  height = 320,
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">
        {title}
      </h2>

      <p className="mt-1 text-xs text-muted">
        {description}
      </p>

      <div
        className="mt-6"
        style={{ height }}
      >
        {children}
      </div>
    </div>
  );
}

export default function ModelPerformance() {
  const summary = useApi('/api/model/summary');

  const comparison = useApi(
    '/api/model/comparison'
  );

  const confusion = useApi(
    '/api/model/confusion-matrix'
  );

  const importance = useApi(
    '/api/model/feature-importance',
    { limit: 10 }
  );

  const monthly = useApi(
    '/api/model/monthly-performance'
  );

  const roc = useApi(
    '/api/model/roc-curve'
  );

  const pr = useApi(
    '/api/model/pr-curve'
  );

  const requests = [
    summary,
    comparison,
    confusion,
    importance,
    monthly,
    roc,
    pr,
  ];

  const loading = requests.some(
    (request) => request.loading
  );

  const error = requests.find(
    (request) => request.error
  )?.error;

  const data = summary.data;

  const metrics = data?.test_metrics || {};

  const baseline = data?.baseline_metrics || {};

  const matrix = confusion.data?.matrix || [];

  const labels = confusion.data?.labels || [
    'Low',
    'Moderate',
    'High',
  ];

  const modelComparison = (
    comparison.data || []
  ).map((item) => ({
    ...item,
    name: modelName(
      item.model || item.model_name
    ),
  }));

  const featureData = (
    importance.data || []
  ).map((item) => ({
    ...item,
    label: item.feature
      .replaceAll('_', ' '),
  }));

  const monthlyData = (
    monthly.data || []
  ).map((item) => ({
    ...item,
    period: item.year_month,
  }));

  const rocData = (roc.data || [])
    .map((item) => ({
      fpr: item.fpr ?? item.false_positive_rate,
      tpr: item.tpr ?? item.true_positive_rate,
    }))
    .filter(
      (item) =>
        item.fpr != null &&
        item.tpr != null
    )
    .sort((a, b) => a.fpr - b.fpr);

  const prData = (pr.data || [])
    .map((item) => ({
      recall: item.recall,
      precision: item.precision,
    }))
    .filter(
      (item) =>
        item.recall != null &&
        item.precision != null
    )
    .sort((a, b) => a.recall - b.recall);

  const missedReduction =
    baseline.missed_high > 0
      ? (
          baseline.missed_high -
          metrics.missed_high
        ) / baseline.missed_high
      : null;

  const f2Improvement =
    metrics.high_f2 != null &&
    baseline.high_f2 != null
      ? (
          metrics.high_f2 -
          baseline.high_f2
        ) * 100
      : null;

  const matrixMax = Math.max(
    1,
    ...matrix.flat()
  );

  return (
    <>
      <PageHeader
        eyebrow="Machine Learning Intelligence"
        title="Model Performance Analytics"
        description="Evaluate predictive reliability, classification performance, and model limitations using the independent 2025 test dataset."
      />

      {loading ? (
        <LoadingState message="Loading model evaluation..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() =>
            requests.forEach(
              (request) => request.refetch()
            )
          }
        />
      ) : data ? (

        <div className="space-y-6">

          {/* EVALUATION INFORMATION */}

          <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">

            <div className="flex items-center gap-3">

              <BrainCircuit
                size={24}
                className="text-primary"
              />

              <h2 className="font-semibold">
                Selected Model: {modelName(data.selected_model)}
              </h2>

            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

              {[
                ['Training Period', '2019–2023'],
                ['Validation Period', '2024'],
                ['Testing Period', '2025'],
                [
                  'Test Observations',
                  formatNumber(data.test_observations),
                ],
              ].map(([label, value]) => (

                <div key={label}>

                  <p className="text-xs text-muted">
                    {label}
                  </p>

                  <p className="mt-1 font-semibold">
                    {value}
                  </p>

                </div>

              ))}

            </div>

          </div>

          {/* KPI CARDS */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <StatCard
              title="Model Accuracy"
              value={percentage(metrics.accuracy)}
              description="Overall correct predictions"
              icon={Target}
            />

            <StatCard
              title="High Class Recall"
              value={percentage(metrics.high_recall)}
              description="Actual High activity identified"
              icon={Radar}
              color="#22C55E"
            />

            <StatCard
              title="High Class F2"
              value={percentage(metrics.high_f2)}
              description="Recall-oriented evaluation"
              icon={ShieldCheck}
              color="#38BDF8"
            />

            <StatCard
              title="High Class ROC-AUC"
              value={percentage(metrics.high_roc_auc)}
              description="High vs non-High discrimination"
              icon={ChartNoAxesCombined}
              color="#A78BFA"
            />

          </div>

          {/* MODEL COMPARISON CHART */}

          <ChartPanel
            title="Comparative Model Performance"
            description="Independent test results across four classification approaches"
            height={350}
          >

            <ResponsiveContainer width="100%" height="100%">

              <BarChart data={modelComparison}>

                <CartesianGrid
                  stroke="#334155"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="name"
                  stroke="#94A3B8"
                  fontSize={11}
                />

                <YAxis
                  domain={[0, 1]}
                  stroke="#94A3B8"
                  fontSize={11}
                  tickFormatter={(v) =>
                    `${Math.round(v * 100)}%`
                  }
                />

                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    percentage(value)
                  }
                />

                <Legend />

                <Bar
                  dataKey="accuracy"
                  name="Accuracy"
                  fill="#64748B"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="high_recall"
                  name="High Recall"
                  fill="#22C55E"
                  radius={[4, 4, 0, 0]}
                />

                <Bar
                  dataKey="high_f2"
                  name="High F2"
                  fill="#F97316"
                  radius={[4, 4, 0, 0]}
                />

              </BarChart>

            </ResponsiveContainer>

          </ChartPanel>

          {/* MODEL COMPARISON TABLE */}

          <div className="rounded-xl border border-border bg-surface p-5">

            <h2 className="text-lg font-semibold">
              Detailed Model Benchmark
            </h2>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-left text-sm">

                <thead>

                  <tr className="border-b border-border text-xs text-muted">

                    {[
                      'Model',
                      'Accuracy',
                      'Macro F1',
                      'High Precision',
                      'High Recall',
                      'High F2',
                    ].map((label) => (

                      <th key={label} className="p-3">
                        {label}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {modelComparison.map((item) => (

                    <tr
                      key={item.name}
                      className={`border-b border-border/60 ${
                        item.name === 'XGBoost'
                          ? 'bg-primary/5'
                          : ''
                      }`}
                    >

                      <td className="p-3 font-semibold">
                        {item.name}
                      </td>

                      <td className="p-3">
                        {percentage(item.accuracy)}
                      </td>

                      <td className="p-3">
                        {percentage(item.macro_f1)}
                      </td>

                      <td className="p-3">
                        {percentage(item.high_precision)}
                      </td>

                      <td className="p-3">
                        {percentage(item.high_recall)}
                      </td>

                      <td className="p-3 font-semibold text-primary">
                        {percentage(item.high_f2)}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            <p className="mt-4 text-xs leading-relaxed text-muted">
              Model selection was performed on the
              2024 validation dataset using High Class F2.
              The 2025 test dataset was reserved for
              independent evaluation.
            </p>

          </div>

          {/* CONFUSION MATRIX */}

          <div className="grid gap-6 xl:grid-cols-2">

            <div className="rounded-xl border border-border bg-surface p-6">

              <h2 className="text-lg font-semibold">
                Confusion Matrix
              </h2>

              <p className="mt-1 text-xs text-muted">
                XGBoost · Actual vs predicted activity
              </p>

              <div className="mt-6 overflow-x-auto">

                <table className="w-full border-separate border-spacing-2 text-center">

                  <thead>

                    <tr>

                      <th className="text-xs text-muted">
                        Actual / Predicted
                      </th>

                      {labels.map((label) => (

                        <th
                          key={label}
                          className="p-2 text-xs text-muted"
                        >
                          {label}
                        </th>

                      ))}

                    </tr>

                  </thead>

                  <tbody>

                    {matrix.map((row, i) => (

                      <tr key={i}>

                        <th className="p-2 text-xs text-muted">
                          {labels[i]}
                        </th>

                        {row.map((value, j) => (

                          <td
                            key={j}
                            className="h-20 rounded-lg text-lg font-bold"
                            style={{
                              backgroundColor:
                                i === j
                                  ? `rgba(249, 115, 22, ${
                                      0.25 +
                                      0.75 * value / matrixMax
                                    })`
                                  : `rgba(100, 116, 139, ${
                                      0.15 +
                                      0.6 * value / matrixMax
                                    })`,
                            }}
                          >

                            {formatNumber(value)}

                          </td>

                        ))}

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              <p className="mt-4 text-xs text-muted">
                Diagonal cells represent correct
                classifications. Off-diagonal cells
                represent classification errors.
              </p>

            </div>

            {/* HIGH CLASS EVALUATION */}

            <div className="rounded-xl border border-border bg-surface p-6">

              <h2 className="text-lg font-semibold">
                High Activity Detection Analysis
              </h2>

              <div className="mt-5 space-y-3">

                {[
                  [
                    'Actual High Observations',
                    metrics.actual_high,
                    '#F97316',
                  ],
                  [
                    'Correct High Predictions',
                    metrics.true_high,
                    '#22C55E',
                  ],
                  [
                    'Missed High Observations',
                    metrics.missed_high,
                    '#EF4444',
                  ],
                  [
                    'False High Alerts',
                    metrics.false_high_alerts,
                    '#EAB308',
                  ],
                ].map(([label, value, color]) => (

                  <div
                    key={label}
                    className="flex items-center justify-between rounded-lg border border-border bg-background p-4"
                  >

                    <span className="text-sm text-muted">
                      {label}
                    </span>

                    <span
                      className="text-xl font-bold"
                      style={{ color }}
                    >
                      {formatNumber(value)}
                    </span>

                  </div>

                ))}

              </div>

            </div>

          </div>

          {/* ROC AND PRECISION RECALL */}

          <div className="grid gap-6 xl:grid-cols-2">

            <ChartPanel
              title="Receiver Operating Characteristic"
              description={`High Class ROC-AUC: ${percentage(metrics.high_roc_auc)}`}
            >

              {rocData.length ? (

                <ResponsiveContainer width="100%" height="100%">

                  <LineChart
                    data={rocData}
                    margin={{ bottom: 25, left: 10 }}
                  >

                    <CartesianGrid
                      stroke="#334155"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="fpr"
                      type="number"
                      domain={[0, 1]}
                      stroke="#94A3B8"
                      fontSize={11}
                      label={{
                        value: 'False Positive Rate',
                        position: 'bottom',
                        fill: '#94A3B8',
                      }}
                    />

                    <YAxis
                      type="number"
                      domain={[0, 1]}
                      stroke="#94A3B8"
                      fontSize={11}
                      label={{
                        value: 'True Positive Rate',
                        angle: -90,
                        position: 'insideLeft',
                        fill: '#94A3B8',
                      }}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                    />

                    <ReferenceLine
                      segment={[
                        { x: 0, y: 0 },
                        { x: 1, y: 1 },
                      ]}
                      stroke="#64748B"
                      strokeDasharray="5 5"
                    />

                    <Line
                      type="linear"
                      dataKey="tpr"
                      name="XGBoost ROC"
                      stroke="#F97316"
                      strokeWidth={2}
                      dot={false}
                    />

                  </LineChart>

                </ResponsiveContainer>

              ) : (

                <p className="text-sm text-muted">
                  ROC curve data unavailable.
                </p>

              )}

            </ChartPanel>

            <ChartPanel
              title="Precision-Recall Curve"
              description={`High Class Average Precision: ${percentage(metrics.high_average_precision)}`}
            >

              {prData.length ? (

                <ResponsiveContainer width="100%" height="100%">

                  <LineChart
                    data={prData}
                    margin={{ bottom: 25, left: 10 }}
                  >

                    <CartesianGrid
                      stroke="#334155"
                      strokeDasharray="3 3"
                    />

                    <XAxis
                      dataKey="recall"
                      type="number"
                      domain={[0, 1]}
                      stroke="#94A3B8"
                      fontSize={11}
                      label={{
                        value: 'Recall',
                        position: 'bottom',
                        fill: '#94A3B8',
                      }}
                    />

                    <YAxis
                      type="number"
                      domain={[0, 1]}
                      stroke="#94A3B8"
                      fontSize={11}
                      label={{
                        value: 'Precision',
                        angle: -90,
                        position: 'insideLeft',
                        fill: '#94A3B8',
                      }}
                    />

                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                    />

                    <Line
                      type="linear"
                      dataKey="precision"
                      name="XGBoost PR"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={false}
                    />

                  </LineChart>

                </ResponsiveContainer>

              ) : (

                <p className="text-sm text-muted">
                  Precision-recall data unavailable.
                </p>

              )}

            </ChartPanel>

          </div>

          {/* FEATURE IMPORTANCE */}

          <ChartPanel
            title="Top 10 Feature Importance"
            description="Relative feature importance in the trained XGBoost model"
            height={400}
          >

            <ResponsiveContainer width="100%" height="100%">

              <BarChart
                data={featureData}
                layout="vertical"
                margin={{ right: 25 }}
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
                  tickFormatter={(value) =>
                    `${(value * 100).toFixed(0)}%`
                  }
                />

                <YAxis
                  type="category"
                  dataKey="label"
                  width={180}
                  stroke="#94A3B8"
                  fontSize={11}
                />

                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    percentage(value)
                  }
                />

                <Bar
                  dataKey="importance"
                  name="Feature Importance"
                  radius={[0, 4, 4, 0]}
                  barSize={20}
                >

                  {featureData.map((item, index) => (

                    <Cell
                      key={item.feature}
                      fill={
                        index === 0
                          ? '#F97316'
                          : '#64748B'
                      }
                    />

                  ))}

                </Bar>

              </BarChart>

            </ResponsiveContainer>

          </ChartPanel>

          {/* MONTHLY PERFORMANCE */}

          <ChartPanel
            title="Temporal Model Performance"
            description="Monthly evaluation across the 2025 held-out test period"
          >

            <ResponsiveContainer width="100%" height="100%">

              <LineChart data={monthlyData}>

                <CartesianGrid
                  stroke="#334155"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="period"
                  stroke="#94A3B8"
                  fontSize={10}
                />

                <YAxis
                  domain={[0, 1]}
                  stroke="#94A3B8"
                  fontSize={11}
                  tickFormatter={(value) =>
                    `${Math.round(value * 100)}%`
                  }
                />

                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value) =>
                    percentage(value)
                  }
                />

                <Legend />

                <Line
                  type="linear"
                  dataKey="accuracy"
                  name="Accuracy"
                  stroke="#64748B"
                  strokeWidth={2}
                />

                <Line
                  type="linear"
                  dataKey="high_recall"
                  name="High Recall"
                  stroke="#22C55E"
                  strokeWidth={2}
                />

                <Line
                  type="linear"
                  dataKey="high_f2"
                  name="High F2"
                  stroke="#F97316"
                  strokeWidth={2}
                />

              </LineChart>

            </ResponsiveContainer>

          </ChartPanel>

          {/* BASELINE IMPROVEMENT */}

          <div className="rounded-xl border border-border bg-surface p-6">

            <div className="flex items-center gap-3">

              <ShieldCheck
                className="text-success"
                size={24}
              />

              <h2 className="text-lg font-semibold">
                Improvement Against Persistence Baseline
              </h2>

            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">

              <div className="rounded-lg border border-border bg-background p-5">

                <p className="text-xs text-muted">
                  High F2 Improvement
                </p>

                <p className="mt-3 text-3xl font-bold text-success">

                  {f2Improvement == null
                    ? 'N/A'
                    : `${f2Improvement.toFixed(2)} pp`}

                </p>

                <p className="mt-2 text-xs text-muted">
                  Percentage-point improvement
                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-5">

                <p className="text-xs text-muted">
                  Missed High Reduction
                </p>

                <p className="mt-3 text-3xl font-bold text-success">
                  {percentage(missedReduction)}
                </p>

                <p className="mt-2 text-xs text-muted">

                  {formatNumber(baseline.missed_high)}

                  {' → '}

                  {formatNumber(metrics.missed_high)}

                  {' missed observations'}

                </p>

              </div>

              <div className="rounded-lg border border-border bg-background p-5">

                <p className="text-xs text-muted">
                  False High Alerts
                </p>

                <p className="mt-3 text-3xl font-bold text-warning">

                  {formatNumber(baseline.false_high_alerts)}

                  {' → '}

                  {formatNumber(metrics.false_high_alerts)}

                </p>

                <p className="mt-2 text-xs text-muted">
                  Increased verification workload
                </p>

              </div>

            </div>

          </div>

          {/* LIMITATIONS */}

          <div className="rounded-xl border border-warning/30 bg-surface p-6">

            <div className="flex items-center gap-3">

              <AlertTriangle
                size={23}
                className="text-warning"
              />

              <h2 className="text-lg font-semibold">
                Model Limitations and Trade-offs
              </h2>

            </div>

            <div className="mt-5 space-y-4 text-sm leading-relaxed text-muted">

              <p>
                XGBoost prioritizes the identification
                of high hotspot activity through a
                recall-oriented F2 evaluation strategy.
                This reduces missed High observations
                but increases false high alerts.
              </p>

              <p>
                Feature importance reflects the model's
                use of input variables and does not
                establish causal relationships.
              </p>

              <p>
                Model scores are not calibrated
                probabilities of wildfire occurrence.
                Predictions represent hotspot activity
                rather than confirmed wildfire incidents.
              </p>

              <div className="flex items-start gap-2">

                <Info
                  size={18}
                  className="shrink-0 text-primary"
                />

                <p>
                  This model is a historical research
                  prototype and requires further
                  prospective validation before
                  operational deployment.
                </p>

              </div>

            </div>

          </div>

        </div>

      ) : null}

    </>
  );
}