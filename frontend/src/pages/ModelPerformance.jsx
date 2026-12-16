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
import HighlighterWipe from '../components/ui/HighlighterWipe'
import RevealSection from '../components/ui/RevealSection'
import ErrorState from '../components/ui/ErrorState'
import ContextualJourneyLinks from '../components/ui/ContextualJourneyLinks'
import { KpiGridSkeleton, PanelSkeleton } from '../components/ui/Skeleton'

import useApi from '../hooks/useApi'
import useAnalyticalContext from '../hooks/useAnalyticalContext'

import { formatNumber, formatPercent } from '../utils/formatters'

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  color: '#0F172A',
}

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
    <RevealSection className="card-3d-ceramic min-w-0 p-5">
      <div>
        <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-[#475569]">{description}</p>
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
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          eyebrow="05 · Evaluasi Ketepatan Model AI"
          title="Seberapa Tepat Prediksi"
          highlightText="Model XGBoost?"
          description="Evaluasi transparan performa model XGBoost melawan 3 pembanding pada data uji terpisah tahun 2025, dilengkapi matriks klasifikasi, kurva ROC/PR, dan fitur pendorong."
        />
      )}

      {summary.loading ? (
        <div className="space-y-6">
          <KpiGridSkeleton count={4} />
          <PanelSkeleton height={320} />
        </div>
      ) : summary.error ? (
        <ErrorState message={summary.error} onRetry={summary.refetch} />
      ) : data ? (
        <>
          {/* PENJELASAN SEDERHANA UNTUK MASYARAKAT + INFO MODEL */}
          <RevealSection className="card-3d-ceramic overflow-hidden p-5 sm:p-6">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#4F46E5] px-3 py-0.5 text-[11px] font-bold text-white">
                    Model Terpilih: {modelName(data.selected_model)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                    Ambang Kelas Tinggi: {String(data.decision_threshold).replace('.', ',')}
                  </span>
                  <span className="rounded-full bg-[#FFF7ED] px-3 py-0.5 text-[11px] font-semibold text-[#C2410C] ring-1 ring-[#FED7AA]">
                    79 Fitur Iklim &amp; Spasial
                  </span>
                </div>

                <h2 className="mt-2.5 text-lg font-bold text-[#0F172A] sm:text-xl">
                  Artinya: Menangkap 80 dari 100 Kejadian Kebakaran Tinggi (Lebih Siaga Dini)
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  XGBoost dipilih berdasarkan skor F2 tertinggi pada data validasi 2024 ({percentage(validation.high_f2)}). Prioritas model adalah <strong className="text-[#0F172A]">meminimalkan kejadian kebakaran tinggi yang terlewat</strong> (turun 64,65% dibanding tebakan historis bulan sebelumnya), dengan konsekuensi peringatan palsu lebih sering muncul sebagai kehati-hatian.
                </p>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ['Data Latih (Training)', '2019–2023 (31.140 observasi)'],
                    ['Data Validasi', '2024 (6.228 observasi)'],
                    ['Data Uji Mandiri', '2025 (6.228 observasi)'],
                    ['Total Observasi Uji', formatNumber(data.test_observations)],
                  ].map(([label, value]) => (
                    <div key={label} className="well-3d p-3">
                      <p className="text-[11px] font-medium text-[#475569]">{label}</p>
                      <p className="mt-1 text-xs font-bold text-[#0F172A] sm:text-sm">{value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-3">
                <SpatialRadarGauge
                  surface="light"
                  value={(metrics.high_recall || 0) * 100}
                  max={100}
                  label="Daya Tangkap"
                  valueText={percentage(metrics.high_recall)}
                  sublabel="620 / 772 Tinggi"
                  tone="forest"
                  size={136}
                />
                <SpatialRadarGauge
                  surface="light"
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

          {/* 4 KARTU METRIK KUNCI DENGAN WARNA SIMBOLIK */}
          <RevealSection stagger={0.07} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Akurasi Keseluruhan"
              value={percentage(metrics.accuracy)}
              badge={`F1 Makro ${percentage(metrics.macro_f1)}`}
              description="Ketepatan 3 kelas pada data uji terpisah 2025"
              accent="#0284C7"
              progress={(metrics.accuracy || 0) * 100}
            />
            <StatCard
              title="Daya Tangkap (Recall) Tinggi"
              value={percentage(metrics.high_recall)}
              badge={`Presisi ${percentage(metrics.high_precision)}`}
              description="620 dari 772 kejadian Tinggi aktual terdeteksi"
              accent="#16A34A"
              progress={(metrics.high_recall || 0) * 100}
            />
            <StatCard
              variant="featured"
              featuredTone="indigo"
              title="Skor F2 Kelas Tinggi"
              value={percentage(metrics.high_f2)}
              description="Metrik utama pemilihan model berbasis daya tangkap"
              progress={(metrics.high_f2 || 0) * 100}
            />
            <StatCard
              title="ROC-AUC Kelas Tinggi"
              value={percentage(metrics.high_roc_auc)}
              badge={`AP ${percentage(metrics.high_average_precision)}`}
              description="Kemampuan model membedakan kelas Tinggi"
              accent="#EA580C"
              progress={(metrics.high_roc_auc || 0) * 100}
            />
          </RevealSection>

          {/* PERBANDINGAN MODEL */}
          <ChartPanel
            title="Perbandingan Performa 4 Pendekatan (Uji 2025)"
            description="Biru = Akurasi · Hijau = Daya Tangkap Kelas Tinggi · Indigo = Skor F2 (keseimbangan utama)"
            height={310}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelComparison}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" stroke="#0F172A" fontSize={11} />
                <YAxis
                  domain={[0, 1]}
                  stroke="#475569"
                  fontSize={11}
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => percentage(value)} />
                <Legend />
                <Bar dataKey="accuracy" name="Akurasi" fill="#0284C7" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="high_recall" name="Daya Tangkap (Recall) Tinggi" fill="#16A34A" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="high_f2" name="Skor F2 Tinggi" fill="#4F46E5" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </ChartPanel>

          {/* TABEL UJI BANDING INTERAKTIF */}
          <RevealSection className="card-3d-ceramic p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
                Tabel <HighlighterWipe tone="indigo">Uji Banding Detail</HighlighterWipe> Tahun 2025
              </h2>
              <span className="text-xs font-medium text-[#4F46E5]">
                Klik baris model untuk meninjau sorotannya
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#475569]">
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
                        className={`cursor-pointer border-b border-slate-100 transition-colors ${
                          isActiveRow ? 'bg-[#EEF2FF]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="p-3 font-bold text-[#0F172A]">
                          {item.name}
                          {item.name === 'XGBoost' && (
                            <span className="ml-2 rounded-full bg-[#4F46E5] px-2 py-0.5 text-[10px] font-bold text-white">
                              Terpilih
                            </span>
                          )}
                        </td>
                        <td className="tabular-nums p-3">{percentage(item.accuracy)}</td>
                        <td className="tabular-nums p-3">{percentage(item.macro_f1)}</td>
                        <td className="tabular-nums p-3">{percentage(item.high_precision)}</td>
                        <td className="tabular-nums p-3">{percentage(item.high_recall)}</td>
                        <td className="tabular-nums p-3 font-bold text-[#4F46E5]">
                          {percentage(item.high_f2)}
                        </td>
                        <td className="tabular-nums p-3">{percentage(item.high_roc_auc)}</td>
                        <td className="tabular-nums p-3">{percentage(item.high_average_precision)}</td>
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
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
                      Sorotan Model: {activeModel.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                      Akurasi {percentage(activeModel.accuracy)} · F1 Makro {percentage(activeModel.macro_f1)} · Daya Tangkap Tinggi {percentage(activeModel.high_recall)} · Presisi Tinggi {percentage(activeModel.high_precision)} · F2 Tinggi <strong className="text-[#4F46E5]">{percentage(activeModel.high_f2)}</strong>.
                    </p>
                  </div>
                  {activeModel.name !== 'XGBoost' && (
                    <button
                      type="button"
                      onClick={() => setSelectedModelName('XGBoost')}
                      className="btn-3d-pill px-3.5 py-1.5 text-xs font-semibold"
                    >
                      Kembali ke XGBoost
                    </button>
                  )}
                </div>
              )
            })()}
          </RevealSection>

          {/* MATRIKS KLASIFIKASI & RINGKASAN KESALAHAN VS KEBERHASILAN */}
          <RevealSection stagger={0.08} className="grid gap-6 xl:grid-cols-2">
            <div className="card-3d-ceramic p-5 sm:p-6">
              <div>
                <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
                  Matriks Klasifikasi Interaktif (XGBoost 2025)
                </h2>
                <p className="mt-0.5 text-xs text-[#475569]">
                  Baris = Kejadian Nyata · Kolom = Prediksi Model · Klik sel untuk membaca artinya
                </p>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-separate border-spacing-2 text-center">
                  <thead>
                    <tr>
                      <th className="text-xs font-semibold text-[#475569]">Aktual \ Prediksi</th>
                      {labels.map((label) => (
                        <th key={label} className="p-2 text-xs font-semibold text-[#475569]">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.map((row, i) => (
                      <tr key={labels[i] || i}>
                        <th className="p-2 text-xs font-semibold text-[#0F172A]">{labels[i]}</th>
                        {row.map((value, j) => {
                          const ratio = value / matrixMax
                          const isDiag = i === j
                          const bg = isDiag
                            ? `rgba(22, 163, 74, ${0.15 + 0.65 * ratio})`
                            : `rgba(220, 38, 38, ${0.1 + 0.55 * ratio})`
                          const fg = isDiag && ratio > 0.5 ? '#FFFFFF' : '#0F172A'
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
                              className={`tabular-nums h-20 cursor-pointer rounded-2xl text-lg font-bold transition-transform hover:scale-[1.03] ${
                                activeCell ? 'ring-2 ring-[#0F172A] ring-offset-2' : ''
                              }`}
                              style={{ backgroundColor: bg, color: fg }}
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
                <div className="well-3d mt-4 p-3.5 text-xs text-[#0F172A]">
                  <strong>
                    Aktual {selectedCell.actual} → Prediksi {selectedCell.predicted}:{' '}
                    {formatNumber(selectedCell.value)} kabupaten-bulan
                  </strong>
                  <p className="mt-1 text-[#475569]">
                    {selectedCell.isDiag
                      ? 'Tebakan model tepat sesuai observasi aktivitas satelit.'
                      : 'Selisih prediksi; model menempatkan kejadian ini ke kategori yang berbeda dari aktualnya.'}
                  </p>
                </div>
              ) : (
                <p className="mt-4 text-xs text-[#475569]">
                  <strong className="text-[#16A34A]">Hijau:</strong> Tebakan tepat sesuai aktual ·{' '}
                  <strong className="text-[#DC2626]">Merah:</strong> Prediksi meleset dari aktual.
                </p>
              )}
            </div>

            <div className="card-3d-ceramic p-5 sm:p-6">
              <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
                Rincian Penangkapan Kelas Tinggi (2025)
              </h2>

              <div className="mt-4 space-y-3">
                {[
                  ['Total Kejadian Tinggi Aktual', metrics.actual_high, '#0F172A', 'border-slate-200 bg-slate-50'],
                  ['Berhasil Dideteksi Lebih Awal', metrics.true_high, '#16A34A', 'border-[#BBF7D0] bg-[#F0FDF4]'],
                  ['Kejadian Tinggi Terlewat', metrics.missed_high, '#DC2626', 'border-[#FECACA] bg-[#FEF2F2]'],
                  ['Peringatan Palsu', metrics.false_high_alerts, '#D97706', 'border-[#FDE68A] bg-[#FFFBEB]'],
                ].map(([label, value, color, cls]) => (
                  <div
                    key={label}
                    className={`flex items-center justify-between rounded-xl border p-3.5 ${cls}`}
                  >
                    <span className="text-xs font-semibold text-[#475569] sm:text-sm">{label}</span>
                    <span className="text-xl font-extrabold" style={{ color }}>
                      <CountUpText value={formatNumber(value)} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>

          {/* PERFORMA BULANAN & PENINGKATAN VS MODEL DASAR */}
          <ChartPanel
            title="Performa Bulanan Model Sepanjang 2025"
            description="Klik titik bulan mana pun untuk langsung membuka peta prediksi bulan tersebut"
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
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="period" stroke="#475569" fontSize={10} />
                <YAxis
                  domain={[0, 1]}
                  stroke="#475569"
                  fontSize={11}
                  tickFormatter={(value) => `${Math.round(value * 100)}%`}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => percentage(value)} />
                <Legend />
                <Line type="linear" dataKey="accuracy" name="Akurasi" stroke="#0284C7" strokeWidth={2} isAnimationActive={false} />
                <Line type="linear" dataKey="high_recall" name="Daya Tangkap Tinggi" stroke="#16A34A" strokeWidth={2.5} isAnimationActive={false} />
                <Line type="linear" dataKey="high_f2" name="F2 Tinggi" stroke="#4F46E5" strokeWidth={2.5} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartPanel>

          <RevealSection className="card-3d-ceramic p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
              Perbandingan Peningkatan Terhadap <HighlighterWipe tone="sky">Tebakan Sederhana</HighlighterWipe>
            </h2>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-4">
                <p className="text-xs font-medium text-[#166534]">Kenaikan Skor F2 Tinggi</p>
                <p className="mt-2 text-2xl font-extrabold text-[#16A34A] sm:text-3xl">
                  {f2Improvement == null ? 'Tdk Tersedia' : `+${f2Improvement.toFixed(2).replace('.', ',')} pp`}
                </p>
                <p className="mt-1.5 text-xs text-[#475569]">
                  Dari {percentage(baseline.high_f2)} menjadi {percentage(metrics.high_f2)}
                </p>
              </div>

              <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-4">
                <p className="text-xs font-medium text-[#0369A1]">Penurunan Kejadian Terlewat</p>
                <p className="mt-2 text-2xl font-extrabold text-[#0284C7] sm:text-3xl">
                  <CountUpText value={percentage(missedReduction)} />
                </p>
                <p className="tabular-nums mt-1.5 text-xs text-[#475569]">
                  {formatNumber(baseline.missed_high)} → {formatNumber(metrics.missed_high)} kejadian terlewat
                </p>
              </div>

              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
                <p className="text-xs font-medium text-[#92400E]">Konsekuensi Peringatan Palsu</p>
                <p className="tabular-nums mt-2 text-2xl font-extrabold text-[#D97706] sm:text-3xl">
                  {formatNumber(baseline.false_high_alerts)} → {formatNumber(metrics.false_high_alerts)}
                </p>
                <p className="mt-1.5 text-xs text-[#92400E]">
                  Lebih banyak verifikasi lapangan diperlukan agar kejadian berbahaya tidak terlewat
                </p>
              </div>
            </div>
          </RevealSection>
        </>
      ) : null}

      {/* KURVA ROC & PRESISI-DAYA TANGKAP */}
      <div className="grid gap-6 xl:grid-cols-2">
        {roc.loading ? (
          <PanelSkeleton height={300} title="Memuat kurva ROC..." />
        ) : roc.error ? (
          <ErrorState message={roc.error} onRetry={roc.refetch} />
        ) : (
          <ChartPanel
            title="Kurva ROC (Kemampuan Pemisahan Risiko)"
            description={`ROC-AUC Kelas Tinggi: ${percentage(metrics.high_roc_auc)}`}
          >
            {rocData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rocData} margin={{ bottom: 25, left: 10 }}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="fpr"
                    type="number"
                    domain={[0, 1]}
                    stroke="#475569"
                    fontSize={11}
                    label={{ value: 'Laju Peringatan Palsu (FPR)', position: 'bottom', fill: '#475569' }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 1]}
                    stroke="#475569"
                    fontSize={11}
                    label={{ value: 'Laju Deteksi Benar (TPR)', angle: -90, position: 'insideLeft', fill: '#475569' }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine
                    segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
                    stroke="#94A3B8"
                    strokeDasharray="5 5"
                  />
                  <Line
                    type="linear"
                    dataKey="tpr"
                    name="ROC XGBoost"
                    stroke="#EA580C"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-[#475569]">Data kurva ROC tidak tersedia.</p>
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
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="recall"
                    type="number"
                    domain={[0, 1]}
                    stroke="#475569"
                    fontSize={11}
                    label={{ value: 'Daya Tangkap (Recall)', position: 'bottom', fill: '#475569' }}
                  />
                  <YAxis
                    type="number"
                    domain={[0, 1]}
                    stroke="#475569"
                    fontSize={11}
                    label={{ value: 'Presisi', angle: -90, position: 'insideLeft', fill: '#475569' }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line
                    type="linear"
                    dataKey="precision"
                    name="PR XGBoost"
                    stroke="#4F46E5"
                    strokeWidth={2.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-[#475569]">Data kurva PR tidak tersedia.</p>
            )}
          </ChartPanel>
        )}
      </div>

      {/* FITUR TERPENTING */}
      {importance.loading ? (
        <PanelSkeleton height={420} title="Memuat fitur terpenting model..." />
      ) : importance.error ? (
        <ErrorState message={importance.error} onRetry={importance.refetch} />
      ) : (
        <ChartPanel
          title="15 Fitur Paling Berpengaruh pada Keputusan Model (XGBoost)"
          description="Menunjukkan seberapa besar masing-masing informasi historis cuaca & api dipertimbangkan AI"
          height={430}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={featureData} layout="vertical" margin={{ right: 25 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                stroke="#475569"
                fontSize={11}
                tickFormatter={(value) => `${(value * 100).toFixed(0)}%`}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={195}
                stroke="#0F172A"
                fontSize={11}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => percentage(value)} />
              <Bar
                dataKey="importance"
                name="Kontribusi Fitur"
                radius={[0, 6, 6, 0]}
                barSize={18}
                isAnimationActive={false}
              >
                {featureData.map((item, index) => (
                  <Cell
                    key={item.feature}
                    fill={
                      index === 0
                        ? '#DC2626'
                        : index < 3
                          ? '#EA580C'
                          : index < 7
                            ? '#4F46E5'
                            : '#64748B'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      )}

      {/* BATASAN MODEL */}
      <RevealSection className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-5 sm:p-6">
        <h2 className="text-base font-bold text-[#0F172A] sm:text-lg">
          Catatan Kejujuran Ilmiah Model AI
        </h2>
        <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#78350F] sm:text-sm">
          <p>
            XGBoost dipilih karena unggul dalam mendeteksi kejadian tinggi lebih awal (Recall 80,31%, F2 69,51% dengan ambang 0,30), memangkas kejadian Tinggi yang terlewat dari 430 menjadi 152 (turun 64,65%).
          </p>
          <p>
            Skor fitur model hanya mencerminkan kontribusi dalam prediksi komputer (bukan pembuktian kausalitas fisik langsung), dan seluruh hasil merupakan uji historis 2025, bukan prakiraan seketika.
          </p>
        </div>

        <ContextualJourneyLinks
          keys={['early-warning', 'vulnerability', 'mitigation']}
        />
      </RevealSection>
    </div>
  )
}
