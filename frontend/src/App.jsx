import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import DashboardLayout from './components/layout/DashboardLayout';

import Overview from './pages/Overview';
import Geospatial from './pages/Geospatial';
import EarlyWarning from './pages/EarlyWarning';
import ModelPerformance from './pages/ModelPerformance';
import Climate from './pages/Climate';
import Vulnerability from './pages/Vulnerability';
import Mitigation from './pages/Mitigation';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<DashboardLayout />}>

          <Route index element={<Overview />} />

          <Route
            path="geospatial"
            element={<Geospatial />}
          />

          <Route
            path="early-warning"
            element={<EarlyWarning />}
          />

          <Route
            path="model-performance"
            element={<ModelPerformance />}
          />

          <Route
            path="climate"
            element={<Climate />}
          />

          <Route
            path="vulnerability"
            element={<Vulnerability />}
          />

          <Route
            path="mitigation"
            element={<Mitigation />}
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Route>
      </Routes>
    </BrowserRouter>
  );
}