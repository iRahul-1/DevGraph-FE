import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useRole } from '../../hooks/useRoles.js'
import { useProfile, useSetTargetRole } from '../../hooks/useProfile.js'
import { ApiError } from '../../lib/errors.js'
import { groupByCategory } from '../../lib/skillIndex.js'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'

export function RoleDetailPage() {
  const { roleId } = useParams()
  const roleQuery = useRole(roleId)
  const profileQuery = useProfile()
  const setTargetRole = useSetTargetRole()
  const [busy, setBusy] = useState(false)
  const [mutationError, setMutationError] = useState(null)

  const ownedIds = useMemo(
    () => new Set((profileQuery.data?.skills || []).map((s) => s.id)),
    [profileQuery.data],
  )

  // requiredSkills is sorted by category then name - NOT learning order. Grouping by
  // category is therefore the honest presentation; the ordered list lives on the dashboard.
  const groups = useMemo(() => groupByCategory(roleQuery.data?.requiredSkills), [roleQuery.data])

  if (roleQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (roleQuery.isError) {
    if (roleQuery.error instanceof ApiError && roleQuery.error.isNotFound) {
      return (
        <EmptyState
          title="No such role"
          description={'Nothing matches the id "' + roleId + '".'}
          action={
            <Link className="link" to="/roles">
              Back to all roles
            </Link>
          }
        />
      )
    }
    return <ErrorState error={roleQuery.error} onRetry={roleQuery.refetch} />
  }

  const role = roleQuery.data
  const isTarget = profileQuery.data?.targetRole?.id === role.id
  const covered = role.requiredSkills.filter((skill) => ownedIds.has(skill.id)).length

  const onSetTarget = async () => {
    setMutationError(null)
    setBusy(true)
    try {
      await setTargetRole.mutateAsync(role.id)
    } catch (err) {
      setMutationError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
        <Link to="/roles" className="hover:text-ink-300">
          Roles
        </Link>
        <span className="px-2">/</span>
        <span className="text-ink-300">{role.name}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-ink-50">{role.name}</h1>
            {isTarget ? <Badge tone="brand">Your target role</Badge> : null}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{role.description}</p>
          <p className="mt-3 text-sm text-ink-400">
            You already have {covered} of {role.requiredSkills.length} required skills.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={'/roles/' + role.id + '/skill-tree'}>
            <Button variant="secondary">Explore the skill tree</Button>
          </Link>
          {isTarget ? (
            <Link to="/dashboard">
              <Button variant="ghost">Go to dashboard</Button>
            </Link>
          ) : (
            <Button loading={busy} onClick={onSetTarget}>
              Set as my target role
            </Button>
          )}
        </div>
      </header>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="text-sm font-semibold text-ink-50">Required skills</h2>
          <p className="mt-0.5 text-xs text-ink-400">
            Grouped by category. For the order to learn them in, see your next steps on the
            dashboard.
          </p>
          {groups.length ? (
            <div className="mt-4 space-y-5">
              {groups.map(({ category, skills }) => (
                <div key={category}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
                    {category}
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {skills.map((skill) => {
                      const owned = ownedIds.has(skill.id)
                      return (
                        <li key={skill.id}>
                          <Link
                            to={'/skills/' + skill.id}
                            title={skill.description}
                            className={
                              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ' +
                              (owned
                                ? 'border-emerald-800 bg-emerald-950/40 text-emerald-200 hover:border-emerald-600'
                                : 'border-ink-700 bg-ink-800/60 text-ink-200 hover:border-brand-500 hover:text-brand-200')
                            }
                          >
                            {owned ? <span aria-hidden="true">+</span> : null}
                            {skill.name}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-500">This role has no required skills recorded.</p>
          )}
        </section>

        <section className="card">
          <h2 className="text-sm font-semibold text-ink-50">Hiring for this role</h2>
          {role.hiringCompanies.length ? (
            <ul className="mt-3 space-y-2">
              {role.hiringCompanies.map((company) => (
                <li
                  key={company}
                  className="rounded-lg border border-ink-800 bg-ink-900/40 px-3 py-2 text-sm text-ink-200"
                >
                  {company}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-500">No companies listed for this role yet.</p>
          )}
        </section>
      </div>
    </div>
  )
}
