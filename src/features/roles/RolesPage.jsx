import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRole, useRoles } from '../../hooks/useRoles.js'
import { useProfile, useSetTargetRole } from '../../hooks/useProfile.js'
import { Badge, Button, ErrorState, Skeleton } from '../../components/ui.jsx'
import { cx } from '../../lib/cx.js'

function RoleCard({ role, isTarget, onSetTarget, busy }) {
  const detail = useRole(role.id)
  return (
    <article
      className={cx(
        'flex h-full flex-col rounded-xl border p-5 transition-colors',
        isTarget
          ? 'border-brand-600 bg-brand-950/30'
          : 'border-ink-800 bg-ink-900/50 hover:border-ink-600',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <Link
          to={'/roles/' + role.id}
          className="text-base font-semibold text-ink-50 hover:text-brand-300"
        >
          {role.name}
        </Link>
        {isTarget ? <Badge tone="brand">Your target</Badge> : null}
      </div>

      <p className="mt-2 line-clamp-3 flex-1 text-sm text-ink-400">{role.description}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-ink-500">
        {detail.data ? (
          <>
            <span>{detail.data.requiredSkills.length} required skills</span>
            {detail.data.hiringCompanies.length ? (
              <span>- {detail.data.hiringCompanies.length} companies hiring</span>
            ) : null}
          </>
        ) : (
          <Skeleton className="h-3 w-32" />
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={'/roles/' + role.id}>
          <Button variant="secondary" size="sm">
            Details
          </Button>
        </Link>
        <Link to={'/roles/' + role.id + '/skill-tree'}>
          <Button variant="ghost" size="sm">
            Skill tree
          </Button>
        </Link>
        {isTarget ? null : (
          <Button size="sm" loading={busy} onClick={() => onSetTarget(role.id)}>
            Set as target
          </Button>
        )}
      </div>
    </article>
  )
}

export function RolesPage() {
  const rolesQuery = useRoles()
  const profileQuery = useProfile()
  const setTargetRole = useSetTargetRole()
  const [busyId, setBusyId] = useState(null)
  const [mutationError, setMutationError] = useState(null)

  const targetRoleId = profileQuery.data?.targetRole?.id ?? null

  const onSetTarget = async (roleId) => {
    setMutationError(null)
    setBusyId(roleId)
    try {
      await setTargetRole.mutateAsync(roleId)
    } catch (err) {
      setMutationError(err)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-ink-50">Job roles</h1>
        <p className="mt-1 text-sm text-ink-400">
          Your target role decides your gap and the order of your next steps. You can change it
          whenever you like.
        </p>
      </header>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      {rolesQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : rolesQuery.isError ? (
        <ErrorState error={rolesQuery.error} onRetry={rolesQuery.refetch} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rolesQuery.data.map((role) => (
            <RoleCard
              key={role.id}
              role={role}
              isTarget={role.id === targetRoleId}
              busy={busyId === role.id}
              onSetTarget={onSetTarget}
            />
          ))}
        </div>
      )}
    </div>
  )
}
