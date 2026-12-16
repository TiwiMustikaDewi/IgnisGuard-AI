
import {
  LayoutDashboard,
  Map,
  Radar,
  ChartNoAxesCombined,
  CloudSun,
  Users,
  ShieldAlert,
} from 'lucide-react'

export const navigation = [
  {
    label: 'Overview',
    path: '/',
    icon: LayoutDashboard,
    description: 'National wildfire intelligence',
  },
  {
    label: 'Geospatial Analysis',
    path: '/geospatial',
    icon: Map,
    description: 'Interactive hotspot mapping',
  },
  {
    label: 'Early Warning',
    path: '/early-warning',
    icon: Radar,
    description: 'Predictive hotspot intelligence',
  },
  {
    label: 'Model Performance',
    path: '/model-performance',
    icon: ChartNoAxesCombined,
    description: 'Machine learning evaluation',
  },
  {
    label: 'Climate Intelligence',
    path: '/climate',
    icon: CloudSun,
    description: 'Climate and ENSO analysis',
  },
  {
    label: 'Vulnerability',
    path: '/vulnerability',
    icon: Users,
    description: 'Demographic intelligence',
  },
  {
    label: 'Mitigation Center',
    path: '/mitigation',
    icon: ShieldAlert,
    description: 'Priority-based recommendations',
  },
]
