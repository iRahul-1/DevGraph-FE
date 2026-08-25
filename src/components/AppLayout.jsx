import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/authContext.js'
import { useHealth } from '../hooks/useHealth.js'
import { Button } from './ui.jsx'
import { cx } from '../lib/cx.js'

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/skills', label: 'Skills' },
  { to: '/roles', label: 'Roles' },
  { to: '/graph', label: 'Graph' },
  { to: '/learning-path', label: 'Learning path' },
]

function Logo() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2 rounded-md">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <circle cx="16" cy="7" r="4" className="fill-brand-500" />
        <circle cx="7" cy="24" r="4" className="fill-emerald-500" />
        <circle cx="25" cy="24" r="4" className="fill-amber-500" />
        <path d="M16 11 7 20M16 11l9 9" className="stroke-ink-500" strokeWidth="2" fill="none" />
      </svg>
      <span className="text-base font-semibold tracking-tight text-ink-50">DevGraph AI</span>
    </Link>
  )
}

/** Dev-only badge from the public health endpoint. Silent when the backend is fine. */
function HealthBadge() {
  const { data } = useHealth()
  if (!data) return null
  const dbDown = data.graphDatabase !== 'REACHABLE'
  const aiOff = data.aiAssistant === 'NOT_CONFIGURED'
  if (!dbDown && !aiOff) return null
  return (
    <span
      className={cx(
        'hidden rounded-md border px-2 py-1 text-xs md:inline-flex',
        dbDown
          ? 'border-red-800 bg-red-950/60 text-red-200'
          : 'border-amber-800 bg-amber-950/50 text-amber-200',
      )}
      title={'graphDatabase: ' + data.graphDatabase + ' | aiAssistant: ' + data.aiAssistant}
    >
      {dbDown ? 'Graph DB unreachable' : 'AI not configured'}
    </span>
  )
}

export function AppLayout() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  const linkClass = ({ isActive }) =>
    cx(
      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-ink-800 text-ink-50' : 'text-ink-300 hover:bg-ink-800/60 hover:text-ink-100',
    )

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <HealthBadge />
            <span className="hidden text-sm text-ink-400 sm:inline">{user?.name}</span>
            <Button variant="secondary" size="sm" onClick={() => signOut()}>
              Sign out
            </Button>
            <button
              type="button"
              className="rounded-lg p-2 text-ink-300 hover:bg-ink-800 md:hidden"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav aria-label="Mobile" className="border-t border-ink-800 px-4 py-2 md:hidden">
            <ul className="flex flex-col gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={linkClass} onClick={() => setMenuOpen(false)}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      <main
        key={location.pathname}
        className="mx-auto w-full max-w-7xl flex-1 animate-fade-in px-4 py-6 sm:px-6 sm:py-8"
      >
        <Outlet />
      </main>

      <footer className="border-t border-ink-800 px-4 py-4 text-center text-xs text-ink-500">
        DevGraph AI - skills, roles and the paths between them.
      </footer>
    </div>
  )
}
