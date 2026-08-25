import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLearningPath, useSkills } from '../../hooks/useSkills.js'
import { ApiError } from '../../lib/errors.js'
import { groupByCategory } from '../../lib/skillIndex.js'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'

function SkillSelect({ id, label, value, onChange, skills, excludeId }) {
  const groups = groupByCategory(skills)
  return (
    <div className="flex-1">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Choose a skill</option>
        {groups.map(({ category, skills: options }) => (
          <optgroup key={category} label={category}>
            {options.map((skill) => (
              <option key={skill.id} value={skill.id} disabled={skill.id === excludeId}>
                {skill.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  )
}

/** steps is ordered start to end and includes both endpoints; length is the hop count. */
function PathStepper({ path }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone="brand">
          {path.length} hop{path.length === 1 ? '' : 's'}
        </Badge>
        <span className="text-sm text-ink-400">
          {path.steps.length} skills including both ends.
        </span>
      </div>

      <ol className="flex flex-wrap items-stretch gap-2 overflow-x-auto pb-2">
        {path.steps.map((skill, position) => (
          <li key={skill.id} className="flex items-center gap-2">
            <Link
              to={'/skills/' + skill.id}
              className="flex min-w-[9rem] flex-col rounded-xl border border-ink-800 bg-ink-900/50 px-4 py-3 transition-colors hover:border-brand-500"
            >
              <span className="text-xs text-ink-500">Step {position + 1}</span>
              <span className="mt-0.5 text-sm font-medium text-ink-50">{skill.name}</span>
              <span className="mt-0.5 text-xs text-ink-500">{skill.category}</span>
            </Link>
            {position < path.steps.length - 1 ? (
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 shrink-0 text-ink-600"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M4 12h14m0 0-5-5m5 5-5 5" />
              </svg>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function LearningPathPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const skillsQuery = useSkills()

  const [from, setFrom] = useState(searchParams.get('from') || '')
  const [to, setTo] = useState(searchParams.get('to') || '')

  // The ids live in the URL so a path can be linked to, e.g. from a skill page.
  useEffect(() => {
    const next = new URLSearchParams()
    if (from) next.set('from', from)
    if (to) next.set('to', to)
    setSearchParams(next, { replace: true })
  }, [from, to, setSearchParams])

  const pathQuery = useLearningPath(from, to)

  const swap = () => {
    setFrom(to)
    setTo(from)
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-ink-50">Learning path</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-400">
          The shortest chain of prerequisites between two skills, up to five hops. Try Java to
          Microservices for a path that always resolves.
        </p>
      </header>

      <section className="card">
        {skillsQuery.isPending ? (
          <div className="flex gap-4">
            <Skeleton className="h-10 flex-1" />
            <Skeleton className="h-10 flex-1" />
          </div>
        ) : skillsQuery.isError ? (
          <ErrorState error={skillsQuery.error} onRetry={skillsQuery.refetch} />
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <SkillSelect
              id="path-from"
              label="From"
              value={from}
              onChange={setFrom}
              skills={skillsQuery.data}
              excludeId={to}
            />
            <Button
              variant="secondary"
              onClick={swap}
              disabled={!from && !to}
              className="sm:mb-0.5"
            >
              Swap
            </Button>
            <SkillSelect
              id="path-to"
              label="To"
              value={to}
              onChange={setTo}
              skills={skillsQuery.data}
              excludeId={from}
            />
          </div>
        )}
      </section>

      {!from || !to ? (
        <EmptyState
          title="Pick two skills"
          description="Choose where you are starting from and where you want to end up."
        />
      ) : pathQuery.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : pathQuery.isError ? (
        // A 404 means one of the ids does not exist; a 400 means the same id twice. Both
        // are user-fixable, so they read as guidance rather than a failure.
        pathQuery.error instanceof ApiError && pathQuery.error.status === 404 ? (
          <EmptyState
            title="One of those skills no longer exists"
            description="Pick the endpoints again from the lists above."
          />
        ) : (
          <ErrorState error={pathQuery.error} onRetry={pathQuery.refetch} />
        )
      ) : pathQuery.data.steps.length === 0 ? (
        // A 200 with an empty steps array is a successful "not connected within five hops",
        // not an error. Never render this as a failure.
        <EmptyState
          icon="/"
          title="No known path"
          description="These two skills are not connected within five hops in the graph. They may belong to different branches entirely - try an endpoint closer to your starting point."
        />
      ) : (
        <section className="card">
          <PathStepper path={pathQuery.data} />
        </section>
      )}
    </div>
  )
}
