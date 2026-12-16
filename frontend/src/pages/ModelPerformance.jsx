import { useMemo, useState } from 'react'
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
} from 'recharts'

import PageHeader from '../components/ui/PageHeader'
import StatCard from '../components/ui/StatCard'
import SpatialRadarGauge from '../components/ui/SpatialRadarGauge'
import CountUpText from '../components/ui/CountUpText'
import RevealSection from '../components/ui/RevealSection'
import ErrorState from '../components/ui/ErrorState'
import ContextualJourneyLinks from '../components/ui/ContextualJourneyLinks'
import { KpiGridSkeleton, PanelSkeleton } from '../components/ui/Skeleton'

import useApi from '../hooks/useApi'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import { formatNumber, formatPercent } from '../utils/formatters'

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15, 18, 26, 0.95)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#F4F4F5',
}

const GRID_COLOR = 'rgba(255, 255, 255, 0.06)'
const AXIS_COLOR = '#A1A1AA'

const MODEL_NAMES = {
  persistence_baseline: 'Model Dasar Historis (Persistence)',
  persistence: 'Model Dasar Historis (Persistence)',
  logistic_regression: 'Logistic Regression',
  random_forest: 'Random Forest',
  xgboost: 'XGBoost',
}

const CLASS_LABELS_ID = {
  Low: 'Rendah',
  Moderate: 'Sedang',
  High: 'Tinggi',
}

function modelName(value) {
  return MODEL_NAMES[value] || value || 'Tidak Diketahui'
}

function percentage(value) {
  return value == null ? 'Tidak Tersedia' : formatPercent(value)
}

function ChartPanel({ title, description, children, height = 300 }) {
  return (
    <RevealSection className="glass-bento min-w-0 p-5">
      <div>
        <h3 className="text-[15.5px] font-semibold tracking-[-0.015em] text-white">
          {title}
        </h3>
        <p className="mt-0.5 text-[12.5px] text-zinc-400">{description}</p>
      </div>
      <div className="mt-4" style={{ height }}>
        {children}
      </div>
    </RevealSection>
  )
}

export default function ModelPerformance({ embedded = false }) {
  const { navigateWithContext } = useAnalyticalContext()
  const [selectedModelName, setSelectedModelName] = useState('XGBoost')
  const [selectedCell, setSelectedCell] = useState(null)

  const summary = useApi('/api/model/summary', {}, { ttlMs: 30 * 60 * 1000 })
  const importance = useApi(
    '/api/model/feature-importance',
    { limit: 15 },
    { ttlMs: 30 * 60 * 1000 },
  )
  const roc = useApi(
    '/api/model/roc-curve',
    { max_points: 400 },
    { ttlMs: 30 * 60 * 1000 },
  )
  const pr = useApi(
    '/api/model/pr-curve',
    { max_points: 400 },
    { ttlMs: 30 * 60 * 1000 },
  )

  const data = summary.data
  const metrics = data?.test_metrics || {}
  const validation = data?.validation_metrics || {}
  const baseline = data?.baseline_metrics || {}
  const matrix = useMemo(
    () => data?.confusion_matrix?.matrix || [],
    [data?.confusion_matrix],
  )
  const labels = useMemo(
    () =>
      (data?.confusion_matrix?.labels || ['Low', 'Moderate', 'High']).map(
        (l) => CLASS_LABELS_ID[l] || l,
      ),
    [data?.confusion_matrix],
  )

  const modelComparison = useMemo(
    () =>
      (data?.model_comparison || []).map((item) => ({
        ...item,
        name: modelName(item.model || item.model_name),
      })),
    [data?.model_comparison],
  )

  const featureData = useMemo(
    () =>
      (importance.data || []).map((item) => ({
        ...item,
        label: item.feature.replaceAll('_', ' '),
      })),
    [importance.data],
  )

  const monthlyData = useMemo(
    () =>
      (data?.monthly_performance || []).map((item) => ({
        ...item,
        period: item.year_month,
      })),
    [data?.monthly_performance],
  )

  const rocData = useMemo(
    () =>
      (roc.data || [])
        .map((item) => ({
          fpr: item.fpr ?? item.false_positive_rate,
          tpr: item.tpr ?? item.true_positive_rate,
        }))
        .filter((item) => item.fpr != null && item.tpr != null)
        .sort((a, b) => a.fpr - b.fpr),
    [roc.data],
  )

  const prData = useMemo(
    () =>
      (pr.data || [])
        .map((item) => ({
          recall: item.recall,
          precision: item.precision,
        }))
        .filter((item) => item.recall != null && item.precision != null)
        .sort((a, b) => a.recall - b.recall),
    [pr.data],
  )

  const missedReduction =
    baseline.missed_high > 0
      ? (baseline.missed_high - metrics.missed_high) / baseline.missed_high
      : null

  const f2Improvement =
    metrics.high_f2 != null && baseline.high_f2 != null
      ? (metrics.high_f2 - baseline.high_f2) * 100
      : null

  const matrixMax = useMemo(
    () => Math.max(1, ...matrix.flat()),
    [matrix],
  )

  return (
    <div className="space-y-5">
      {!embedded && (
        <PageHeader
          eyebrow="05 · Evaluasi Ketepatan Model AI"
          title="Seberapa Tepat Prediksi"
          accentText="Model XGBoost?"
          accentTone="indigo"
          description="Evaluasi transparan performa XGBoost melawan 3 pembanding pada data uji terpisah tahun 2025."
        />
      )}

      {summary.loading ? (
        <div className="space-y-5">
          <KpiGridSkeleton count={4} />
          <PanelSkeleton height={320} />
        </div>
      ) : summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : data ? (
        <>
          <RevealSection className="glass-bento-ember overflow-hidden p-5 sm:p-6">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-orange-400/40 bg-orange-500/20 px-3 py-0.5 text-[11px] font-medium text-orange-200">
                    Model Terpilih: {modelName(data.selected_model)}
                  </span>
                  <span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-0.5 text-[11px] font-medium text-zinc-200">
                    Ambang Kelas Tinggi: {String(data.decision_threshold).replace('.', ',')}
                  </span>
                  <span className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-0.5 text-[11px] font-medium text-indigo-200">
                    79 Fitur Iklim &amp; Spasial
                  </span>
                </div>

                <h3 className="mt-2.5 text-[18px] font-semibold tracking-[-0.015em] text-white sm:text-[20px]">
                  Menangkap 80 dari 100 Lonjakan Tinggi 2 Bulan Lebih Awal
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">
                  XGBoost dipilih dari skor F2 validasi 2024 tertinggi ({percentage(validation.high_f2)}), memangkas kejadian tinggi yang terlewat hingga <strong className="font-semibold text-white">64,65%</strong> dibanding baseline historis.
                </p>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['Data Latih (Training)', '2019–2023 (31.140 obs)'],
                    ['Data Validasi', '2024 (6.228 obs)'],
                    ['Data Uji Mandiri', '2025 (6.228 obs)'],
                    ['Total Observasi Uji', formatNumber(data.test_observations)],
                  ].map(([label, value]) => (
                    <div key={label} className="well-3d p-3">
                      <p className="text-[11px] text-zinc-400">{label}</p>
                      <p className="mt-1 text-[13px] font-medium text-white">{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-3">
                <SpatialRadarGauge
                  surface="dark"
                  value={(metrics.high_recall || 0) * 100}
                  max={100}
                  label="Daya Tangkap"
                  valueText={percentage(metrics.high_recall)}
                  sublabel="620 / 772 Tinggi"
                  tone="ember"
                  size={136}
                />
                <SpatialRadarGauge
                  surface="dark"
                  value={(metrics.high_f2 || 0) * 100}
                  max={100}
                  label="Skor F2"
                  valueText={percentage(metrics.high_f2)}
                  sublabel="Metrik Seleksi 2024"
                  tone="indigo"
                  size={136}
                />
              </div>
            </div>
          </RevealSection>

          <RevealSection stagger={0.07} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Akurasi Keseluruhan"
              value={percentage(metrics.accuracy)}
              badge={`F1 Makro ${percentage(metrics.macro_f1)}`}
              description="Ketepatan 3 kelas pada data uji 2025"
              accent="#38BDF8"
              progress={(metrics.accuracy || 0) * 100}
            />
            <StatCard
              title="Daya Tangkap (Recall) Tinggi"
              value={percentage(metrics.high_recall)}
              badge={`Presisi ${percentage(metrics.high_precision)}`}
              description="620 dari 772 kejadian Tinggi aktual terdeteksi"
              accent="#22C55E"
              progress={(metrics.high_recall || 0) * 100}
            />
            <StatCard
              variant="featured"
              featuredTone="ember"
              title="Skor F2 Kelas Tinggi"
              value={percentage(metrics.high_f2)}
              description="Metrik utama pemilihan model berbasis recall"
              progress={(metrics.high_f2 || 0) * 100}
            />
            <StatCard
              title="ROC-AUC Kelas Tinggi"
              value={percentage(metrics.high_roc_auc)}
              badge={`AP ${percentage(metrics.high_average_precision)}`}
              description="Kemampuan pemisahan kelas Tinggi"
              accent="#F97316"
              progress={(metrics.high_roc_auc || 0) * 100}
            />
          </RevealSection>

          <ChartPanel
            title="Perbandingan Performa 4 Pendekatan (Uji 2025)"
            description="Biru = Akurasi · Hijau = Daya Tangkap Kelas Tinggi · Oranye = Skor F2"
            height={300}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelComparison}>
                <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke={AXIS_COLOR} fontSize={11} />
                <YAxis
                  domain={[0, 1]}
                  stroke={AXIS_COLOR}
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(value) => percentage(value)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="accuracy" name="Akurasi" fill="#38BDF8" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="high_recall" name="Daya Tangkap (Recall) Tinggi" fill="#22C55E" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="high_f2" name="Skor F2 Tinggi" fill="#F97316" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>

          <RevealSection className="glass-bento p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16.5px] font-semibold text-white">
                Tabel{' '}
                <span className="title-accent-ember mx-1">
                  Uji Banding Detail
                </span>{' '}
                Tahun 2025
              </h3>
              <span className="text-xs text-zinc-400">
                Klik baris model untuk meninjau sorotannya
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-xs font-medium text-zinc-400">
                    {[
                      'Model',
                      'Akurasi',
                      'F1 Makro',
                      'Presisi Tinggi',
                      'Daya Tangkap Tinggi',
                      'F2 Tinggi',
                      'ROC-AUC Tinggi',
                      'Presisi Rata-rata',
                    ].map((label) => (
                      <th key={label} className="p-3">{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modelComparison.map((item) => {
                    const isActiveRow = selectedModelName === item.name
                    return (
                      <tr
                        key={item.name}
                        onClick={() => setSelectedModelName(item.name)}
                        className={`cursor-pointer border-b border-white/6 transition-colors ${
                          isActiveRow ? 'bg-orange-500/15' : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <td className="p-3 font-medium text-white">
                          {item.name}
                          {item.name === 'XGBoost' && (
                            <span className="ml-2 rounded-full border border-orange-400/40 bg-orange-500/20 px-2 py-0.5 text-[10px] font-medium text-orange-200">
                              Terpilih
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.accuracy)}</td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.macro_f1)}</td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.high_precision)}</td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.high_recall)}</td>
                        <td className="tabular-nums p-3 font-semibold text-orange-400">
                          {percentage(item.high_f2)}
                        </td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.high_roc_auc)}</td>
                        <td className="tabular-nums p-3 text-zinc-300">{percentage(item.high_average_precision)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {(() => {
              const activeModel =
                modelComparison.find((m) => m.name === selectedModelName) ||
                modelComparison[modelComparison.length - 1]
              if (!activeModel) return null
              return (
                <div className="well-3d mt-4 flex flex-wrap items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-[10.5px] font-medium uppercase tracking-wider text-orange-400">
                      Sorotan Model: {activeModel.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      Akurasi {percentage(activeModel.accuracy)} · F1 Makro {percentage(activeModel.macro_f1)} · Daya Tangkap Tinggi {percentage(activeModel.high_recall)} · Presisi Tinggi {percentage(activeModel.high_precision)} · F2 Tinggi <span className="font-semibold text-orange-300">{percentage(activeModel.high_f2)}</span>.
                    </p>
                  </div>
                  {activeModel.name !== 'XGBoost' && (
                    <button
                      type="button"
                      onClick={() => setSelectedModelName('XGBoost')}
                      className="btn-3d-pill px-3.5 py-1.5 text-xs font-medium"
                    >
                      Kembali ke XGBoost
                    </button>
                  )}
                </div>
              )
            })()}
          </RevealSection>

          <RevealSection stagger={0.08} className="grid gap-5 xl:grid-cols-2">
            <div className="glass-bento p-5 sm:p-6">
              <h3 className="text-[16px] font-semibold text-white">
                Matriks Klasifikasi Interaktif (XGBoost 2025)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Baris = Kejadian Nyata · Kolom = Prediksi Model · Klik sel untuk detail
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-separate border-spacing-2 text-center">
                  <thead>
                    <tr>
                      <th className="text-xs font-medium text-zinc-400">Aktual \ Prediksi</th>
                      {labels.map((label) => (
                        <th key={label} className="p-2 text-xs font-medium text-zinc-400">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((row, i) => (
                      <tr key={labels[i] || i}>
                        <th className="p-2 text-xs font-medium text-zinc-200">{labels[i]}</th>
                        {row.map((value, j) => {
                          const ratio = value / matrixMax
                          const isDiag = i === j
                          const bg = isDiag
                            ? `rgba(34, 197, 94, ${0.15 + 0.55 * ratio})`
                            : `rgba(239, 68, 68, ${0.12 + 0.5 * ratio})`
                          const activeCell = selectedCell?.i === i && selectedCell?.j === j
                          return (
                            <td
                              key={j}
                              onClick={() =>
                                setSelectedCell({
                                  i,
                                  j,
                                  actual: labels[i],
                                  predicted: labels[j],
                                  value,
                                  isDiag,
                                })
                              }
                              className={`tabular-nums h-18 cursor-pointer rounded-2xl text-lg font-semibold text-white transition-transform hover:scale-[1.03] ${
                                activeCell ? 'ring-2 ring-orange-400' : ''
                              }`}
                              style={{ backgroundColor: bg }}
                            >
                              {formatNumber(value)}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selectedCell ? (
                <div className="well-3d mt-4 p-3.5 text-xs text-zinc-200">
                  <span className="font-semibold text-white">
                    Aktual {selectedCell.actual} → Prediksi {selectedCell.predicted}:{' '}
                    {formatNumber(selectedCell.value)} kabupaten-bulan
                  </span>
                  <p className="mt-1 text-zinc-400">
                    {selectedCell.isDiag
                      ? 'Prediksi model sesuai dengan observasi aktivitas satelit.'
                      : 'Selisih klasifikasi terhadap kelas aktual.'}
                  </p>
                </div>
              ) : (
                <p className="mt-4 text-xs text-zinc-400">
                  <span className="font-medium text-emerald-400">Hijau:</span> Tepat sesuai aktual ·{' '}
                  <span className="font-medium text-red-400">Merah:</span> Selisih klasifikasi.
                </p>
              )}
            </div>

            <div className="glass-bento p-5 sm:p-6">
              <h3 className="text-[16px] font-semibold text-white">
                Rincian Penangkapan Kelas Tinggi (2025)
              </h3>

              <div className="mt-4 space-y-2.5">
                {[
                  ['Total Kejadian Tinggi Aktual', metrics.actual_high, 'text-white', 'well-3d'],
                  ['Berhasil Dideteksi Lebih Awal', metrics.true_high, 'text-emerald-400', 'border-emerald-500/25 bg-emerald-500/10'],
                  ['Kejadian Tinggi Terlewat', metrics.missed_high, 'text-red-400', 'border-red-500/25 bg-red-500/10'],
                  ['Peringatan Palsu', metrics.false_high_alerts, 'text-amber-400', 'border-amber-500/25 bg-amber-500/10'],
                ].map(([label, value, colorCls, cls]) => (
                  <div
                    key={label}
                    className={`flex items-center justify-between rounded-xl border p-3.5 ${cls}`}
                  >
                    <span className="text-[13px] font-normal text-zinc-300">{label}</span>
                    <span className={`tabular-nums text-xl font-semibold ${colorCls}`}>
                      <CountUpText value={formatNumber(value)} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>

          <ChartPanel
            title="Performa Bulanan Model Sepanjang 2025"
            description="Klik titik bulan mana pun untuk membuka peta prediksi bulan tersebut"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthlyData}
                onClick={(state) => {
                  const monthNum = state?.activePayload?.[0]?.payload?.month
                  if (monthNum) {
                    navigateWithContext('/prediksi-model?tab=peringatan', { month: monthNum })
                  }
                }}
              >
                <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="period" stroke={AXIS_COLOR} fontSize={10.5} />
                <YAxis
                  domain={[0, 1]}
                  stroke={AXIS_COLOR}
                  fontSize={11}
                  tickFormatter={(value) => `${Math.round(value * 100)}%`}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => percentage(value)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="linear" dataKey="accuracy" name="Akurasi" stroke="#38BDF8" strokeWidth={2} isAnimationActive={false} />
                <Line type="linear" dataKey="high_recall" name="Daya Tangkap Tinggi" stroke="#22C55E" strokeWidth={2.5} isAnimationActive={false} />
                <Line type="linear" dataKey="high_f2" name="F2 Tinggi" stroke="#F97316" strokeWidth={2.5} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <RevealSection className="glass-bento p-5 sm:p-6">
            <h3 className="text-[16.5px] font-semibold text-white">
              Peningkatan Terhadap{' '}
              <span className="title-accent-sky ml-1">Baseline Historis</span>
            </h3>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
                <p className="text-xs text-emerald-300">Kenaikan Skor F2 Tinggi</p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-emerald-300 sm:text-[28px]">
                  {f2Improvement == null ? '—' : `+${f2Improvement.toFixed(2).replace('.', ',')} pp`}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Dari {percentage(baseline.high_f2)} menjadi {percentage(metrics.high_f2)}
                </p>
              </div>

              <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-4">
                <p className="text-xs text-sky-300">Penurunan Kejadian Terlewat</p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-sky-300 sm:text-[28px]">
                  <CountUpText value={percentage(missedReduction)} />
                </p>
                <p className="tabular-nums mt-1.5 text-xs text-zinc-400">
                  {formatNumber(baseline.missed_high)} → {formatNumber(metrics.missed_high)} kejadian terlewat
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
                <p className="text-xs text-amber-300">Konsekuensi Peringatan Palsu</p>
                <p className="tabular-nums mt-2 text-2xl font-semibold text-amber-300 sm:text-[28px]">
                  {formatNumber(baseline.false_high_alerts)} → {formatNumber(metrics.false_high_alerts)}
                </p>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Trade-off verifikasi lapangan agar lonjakan berbahaya tidak terlewat
                </p>
              </div>
            </div>
          </RevealSection>
        </>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        {roc.loading ? (
          <PanelSkeleton height={300} title="Memuat kurva ROC..." />
        ) : roc.error ? (
          <ErrorState message={roc.error} onRetry={roc.refetch} />
        ) : (
          <ChartPanel
            title="Kurva ROC (Pemisahan Risiko)"
            description={`ROC-AUC Kelas Tinggi: ${percentage(metrics.high_roc_auc)}`}
          >
            {rocData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rocData} margin={{ bottom: 25, left: 10 }}>
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="fpr"
                    type="number"
                    domain={[0, 1]}
                    stroke={AXIS_COLOR}
                    fontSize={11}
                    label={{ value: 'Laju Peringatan Palsu (FPR)', position: 'bottom', fill: AXIS_COLOR, fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 1]}
                    stroke={AXIS_COLOR}
                    fontSize={11}
                    label={{ value: 'Laju Deteksi Benar (TPR)', angle: -90, position: 'insideLeft', fill: AXIS_COLOR, fontSize: 11 }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine
                    segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
                    stroke="rgba(255,255,255,0.22)"
                    strokeDasharray="5 5"
                  />
                  <Line
                    type="linear"
                    dataKey="tpr"
                    name="ROC XGBoost"
                    stroke="#F97316"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-zinc-400">Data kurva ROC tidak tersedia.</p>
            )}
          </ChartPanel>
        )}

        {pr.loading ? (
          <PanelSkeleton height={300} title="Memuat kurva Presisi-Daya Tangkap..." />
        ) : pr.error ? (
          <ErrorState message={pr.error} onRetry={pr.refetch} />
        ) : (
          <ChartPanel
            title="Kurva Presisi–Daya Tangkap"
            description={`Presisi Rata-rata Kelas Tinggi: ${percentage(metrics.high_average_precision)}`}
          >
            {prData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={prData} margin={{ bottom: 25, left: 10 }}>
                  <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="recall"
                    type="number"
                    domain={[0, 1]}
                    stroke={AXIS_COLOR}
                    fontSize={11}
                    label={{ value: 'Daya Tangkap (Recall)', position: 'bottom', fill: AXIS_COLOR, fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 1]}
                    stroke={AXIS_COLOR}
                    fontSize={11}
                    label={{ value: 'Presisi', angle: -90, position: 'insideLeft', fill: AXIS_COLOR, fontSize: 11 }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line
                    type="linear"
                    dataKey="precision"
                    name="PR XGBoost"
                    stroke="#818CF8"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-zinc-400">Data kurva PR tidak tersedia.</p>
            )}
          </ChartPanel>
        )}
      </div>

      {importance.loading ? (
        <PanelSkeleton height={420} title="Memuat fitur terpenting model..." />
      ) : importance.error ? (
        <ErrorState message={importance.error} onRetry={importance.refetch} />
      ) : (
        <ChartPanel
          title="15 Fitur Paling Berpengaruh (XGBoost)"
          description="Kontribusi variabel historis cuaca & titik panas dalam keputusan klasifikasi AI"
          height={420}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={featureData} layout="vertical" margin={{ right: 25 }}>
              <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                stroke={AXIS_COLOR}
                fontSize={11}
                tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={190}
                stroke="#E4E4E7"
                fontSize={11}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(value) => percentage(value)} />
              <Bar
                dataKey="importance"
                name="Kontribusi Fitur"
                radius={[0, 6, 6, 0]}
                barSize={17}
                isAnimationActive={false}
              >
                {featureData.map((item, index) => (
                  <Cell
                    key={item.feature}
                    fill={
                      index === 0
                        ? '#EF4444'
                        : index < 3
                          ? '#F97316'
                          : index < 7
                            ? '#FB923C'
                            : '#475569'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      )}

      <RevealSection className="glass-bento border-amber-500/25 p-5">
        <h4 className="text-sm font-semibold text-amber-300">
          Catatan Kejujuran Ilmiah Model AI
        </h4>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Seluruh hasil merupakan evaluasi uji historis tahun 2025 (Recall 80,31%, F2 69,51%, ambang 0,30) dan bukan prakiraan seketika. Kontribusi fitur mencerminkan bobot prediktif model komputer, bukan pembuktian kausalitas fisik langsung.
        </p>
        <ContextualJourneyLinks
          keys={['early-warning', 'vulnerability', 'mitigation']}
        />
      </RevealSection>
    </div>
  )
}
