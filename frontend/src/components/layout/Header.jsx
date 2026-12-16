
import {
  Menu,
  Globe2,
  Database,
} from 'lucide-react'

import { useLocation } from 'react-router-dom'
import { navigation } from '../../constants/navigation'
import useApi from '../../hooks/useApi'

export default function Header({ onMenuClick }) {
  const location = useLocation()

  const currentPage = navigation.find(
    (item) => item.path === location.pathname
  )

  const { data, loading, error } = useApi('/api/health')

  const online = !error && data?.status === 'healthy'

  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-md md:px-6">

      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="text-muted lg:hidden"
        >
          <Menu size={24} />
        </button>

        <div>
          <p className="text-xs text-muted">
            Intelligence Workspace
          </p>

          <h2 className="text-sm font-semibold md:text-base">
            {currentPage?.label || 'Dashboard'}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-2 text-xs text-muted md:flex">
          <Globe2 size={15} />
          Indonesia
        </div>

        <div className="hidden items-center gap-2 text-xs text-muted sm:flex">
          <Database size={15} />
          Historical 2025
        </div>

        <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              loading
                ? 'bg-warning'
                : online
                  ? 'bg-success'
                  : 'bg-danger'
            }`}
          />

          <span className="text-xs">
            {loading
              ? 'Connecting'
              : online
                ? 'API Online'
                : 'API Offline'}
          </span>
        </div>
      </div>
    </header>
  )
}
