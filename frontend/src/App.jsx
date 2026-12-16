import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import DashboardLayout from './components/layout/DashboardLayout'
import ErrorBoundary from './components/ui/ErrorBoundary'
import { KpiGridSkeleton, PanelSkeleton } from './components/ui/Skeleton'
import { AnalyticalProvider } from './context/AnalyticalContext'

const Overview = lazy(() => import('./pages/Overview'))
const PetaIklim = lazy(() => import('./pages/PetaIklim'))
const PrediksiModel = lazy(() => import('./pages/PrediksiModel'))
const MitigasiKerentanan = lazy(() => import('./pages/MitigasiKerentanan'))

function RouteFallback() {
  return (
    <div className="space-y-6">
      <KpiGridSkeleton count={4} />
      <PanelSkeleton height={320} />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AnalyticalProvider>
          <Routes>
            <Route element={<DashboardLayout />}>
              <Route
                path="/"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <Overview />
                  </Suspense>
                }
              />

              {/* 4 Modul Utama */}
              <Route
                path="/peta-iklim"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PetaIklim />
                  </Suspense>
                }
              />
              <Route
                path="/prediksi-model"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PrediksiModel />
                  </Suspense>
                }
              />
              <Route
                path="/mitigasi-risiko"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <MitigasiKerentanan />
                  </Suspense>
                }
              />

              {/* Alias Kompatibilitas Rute Lama */}
              <Route
                path="/geospatial"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PetaIklim defaultTab="sebaran" />
                  </Suspense>
                }
              />
              <Route
                path="/climate"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PetaIklim defaultTab="iklim" />
                  </Suspense>
                }
              />
              <Route
                path="/early-warning"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PrediksiModel defaultTab="peringatan" />
                  </Suspense>
                }
              />
              <Route
                path="/model-performance"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PrediksiModel defaultTab="evaluasi" />
                  </Suspense>
                }
              />
              <Route
                path="/mitigation"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <MitigasiKerentanan defaultTab="mitigasi" />
                  </Suspense>
                }
              />
              <Route
                path="/vulnerability"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <MitigasiKerentanan defaultTab="kerentanan" />
                  </Suspense>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AnalyticalProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
