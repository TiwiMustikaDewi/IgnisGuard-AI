
import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import Sidebar from './Sidebar'
import Header from './Header'

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:ml-64">
        <Header
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-4 md:p-6 xl:p-8">
          <Outlet />
        </main>

        <footer className="border-t border-border px-6 py-4 text-xs leading-relaxed text-muted">
          <p>
            IgnisGuard AI · Research Prototype · 2026
          </p>

          <p className="mt-1">
            Historical evaluation and decision support.
            Not an operational emergency warning system.
          </p>
        </footer>
      </div>
    </div>
  )
}
