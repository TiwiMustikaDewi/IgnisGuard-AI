
import { NavLink } from 'react-router-dom'
import { Flame, X } from 'lucide-react'
import { navigation } from '../../constants/navigation'

export default function Sidebar({
  open,
  onClose,
}) {
  return (
    <>
      {open && (
        <button
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed left-0 top-0 z-50
          flex h-screen w-64 flex-col
          border-r border-border bg-panel
          transition-transform duration-200
          lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex items-center gap-3 border-b border-border p-5">
          <div className="rounded-xl bg-primary/15 p-2.5">
            <Flame className="h-7 w-7 text-primary" />
          </div>

          <div>
            <h1 className="text-lg font-bold">
              IgnisGuard
              <span className="text-primary"> AI</span>
            </h1>

            <p className="text-[10px] tracking-widest text-muted">
              WILDFIRE INTELLIGENCE
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="ml-auto text-muted lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-widest text-muted">
            INTELLIGENCE WORKSPACE
          </p>

          <div className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={onClose}
                  className={({ isActive }) => `
                    flex items-center gap-3 rounded-lg
                    px-3 py-3 text-sm transition-colors
                    ${isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted hover:bg-surface hover:text-white'
                    }
                  `}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </div>
        </nav>

        <div className="border-t border-border p-4">
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary" />

              <span className="text-xs font-medium">
                Research Prototype
              </span>
            </div>

            <p className="text-[11px] leading-relaxed text-muted">
              Beyond Prediction,
              Towards Prevention.
            </p>

            <p className="mt-3 text-[10px] text-muted">
              VERSION 1.0
            </p>
          </div>
        </div>
      </aside>
    </>
  )
}
