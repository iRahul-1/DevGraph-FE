import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useRoleSkillTree } from '../../hooks/useGraph.js'
import { useRole } from '../../hooks/useRoles.js'
import { useProfile, useSetTargetRole } from '../../hooks/useProfile.js'
import { ApiError } from '../../lib/errors.js'
import { Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'
import { GraphExplorer } from '../../components/GraphExplorer.jsx'
import { NodeDetailPanel } from '../graph/NodeDetailPanel.jsx'

/** "Explore this career path" before committing to a target role. Same graph shape as /graph. */
export function RoleSkillTreePage() {
  const { roleId } = useParams()
  const treeQuery = useRoleSkillTree(roleId)
  const roleQuery = useRole(roleId)
  const profileQuery = useProfile()
  const setTargetRole = useSetTargetRole()
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [mutationError, setMutationError] = useState(null)

  const isTarget = profileQuery.data?.targetRole?.id === roleId

  if (treeQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-[560px]" />
      </div>
    )
  }

  if (treeQuery.isError) {
    if (treeQuery.error instanceof ApiError && treeQuery.error.isNotFound) {
      return (
        <EmptyState
          title="No such role"
          description={'There is no skill tree for the id "' + roleId + '".'}
          action={
            <Link className="link" to="/roles">
              Back to all roles
            </Link>
          }
        />
      )
    }
    return <ErrorState error={treeQuery.error} onRetry={treeQuery.refetch} />
  }

  const onSetTarget = async () => {
    setMutationError(null)
    setBusy(true)
    try {
      await setTargetRole.mutateAsync(roleId)
    } catch (err) {
      setMutationError(err)
    } finally {
      setBusy(false)
    }
  }

  const roleName = roleQuery.data?.name || 'this role'

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
        <Link to="/roles" className="hover:text-ink-300">
          Roles
        </Link>
        <span className="px-2">/</span>
        <Link to={'/roles/' + roleId} className="hover:text-ink-300">
          {roleName}
        </Link>
        <span className="px-2">/</span>
        <span className="text-ink-300">Skill tree</span>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink-50">{roleName} skill tree</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">
            The role sits at the root, with REQUIRES edges to its skills and PREREQUISITE_OF chains
            beyond. This is the whole path, not just your part of it.
          </p>
        </div>
        {isTarget ? (
          <Link to="/dashboard">
            <Button variant="secondary">Your dashboard</Button>
          </Link>
        ) : (
          <Button loading={busy} onClick={onSetTarget}>
            Set as my target role
          </Button>
        )}
      </header>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <GraphExplorer
          data={treeQuery.data}
          selectedId={selected?.id ?? null}
          onSelectNode={setSelected}
        />
        <div className="lg:sticky lg:top-20 lg:self-start">
          <NodeDetailPanel node={selected} />
        </div>
      </div>
    </div>
  )
}
