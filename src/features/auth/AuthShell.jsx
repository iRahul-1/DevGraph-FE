import { Link } from 'react-router-dom'

/** The split panel shared by /login and /register. */
export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Link to="/login" className="mb-8 flex items-center gap-2">
            <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
              <circle cx="16" cy="7" r="4" className="fill-brand-500" />
              <circle cx="7" cy="24" r="4" className="fill-emerald-500" />
              <circle cx="25" cy="24" r="4" className="fill-amber-500" />
              <path
                d="M16 11 7 20M16 11l9 9"
                className="stroke-ink-500"
                strokeWidth="2"
                fill="none"
              />
            </svg>
            <span className="text-lg font-semibold tracking-tight text-ink-50">DevGraph AI</span>
          </Link>

          <h1 className="text-2xl font-semibold text-ink-50">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-ink-400">{subtitle}</p> : null}

          <div className="mt-8">{children}</div>

          {footer ? <div className="mt-6 text-sm text-ink-400">{footer}</div> : null}
        </div>
      </div>

      <aside className="hidden border-l border-ink-800 bg-ink-900/40 lg:flex lg:items-center lg:justify-center lg:px-12">
        <div className="max-w-md">
          <h2 className="text-xl font-semibold text-ink-50">
            What should I learn next, and in what order?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-300">
            DevGraph answers that from a graph, not a flat checklist. A role requires skills, skills
            are prerequisites of other skills, skills use technologies, and resources teach them.
            Your gap comes back already sorted into learning order.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-ink-300">
            {[
              'Pick a target role, mark what you already know.',
              'Get an ordered path with prerequisites first.',
              'Explore the graph and ask the AI assistant why.',
            ].map((line, i) => (
              <li key={line} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-900/70 text-xs font-semibold text-brand-200">
                  {i + 1}
                </span>
                {line}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
