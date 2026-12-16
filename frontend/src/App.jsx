import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import DashboardLayout from './components/layout/DashboardLayout'
import ErrorBoundary from './components/ui/ErrorBoundary'
import { KpiGridSkeleton, PanelSkeleton } from './components/ui/Skeleton'
import { AnalyticalProvider } from './context/AnalyticalContext'

const UnifiedDashboard = lazy(() => import('./pages/UnifiedDashboard'))

function RouteFallback() {
  return (
    <div className="space-y-6">
      <KpiGridSkeleton count={4} />
      <PanelSkeleton height={320} />
    </div>
  )
}

const CONNECTED_PATHS = [
  '/',
  '/peta-iklim',
  '/prediksi-model',
  '/mitigasi-risiko',
  '/geospatial',
  '/climate',
  '/early-warning',
  '/model-performance',
  '/mitigation',
  '/vulnerability',
]

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AnalyticalProvider>
          <Routes>
            <Route element={<DashboardLayout />}>
              {CONNECTED_PATHS.map((routePath) => (
                <Route
                  key={routePath}
                  path={routePath}
                  element={
                    <Suspense fallback={<RouteFallback />}>
                      <UnifiedDashboard />
                    </Suspense>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AnalyticalProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
