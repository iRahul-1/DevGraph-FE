import { Link } from 'react-router-dom'
import { useSkill } from '../../hooks/useSkills.js'
import { Badge, Skeleton } from '../../components/ui.jsx'

/** Clicking a Skill node opens its detail, one hop of context, without leaving the graph. */
function SkillPanel({ skillId }) {
  const { data, isPending, isError, error } = useSkill(skillId)

  if (isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    )
  }

  if (isError) return <p className="text-sm text-red-300">{error?.message}</p>

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h3 className="text-base font-semibold text-ink-50">{data.name}</h3>
          <Badge tone="brand">{data.category}</Badge>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink-300">{data.description}</p>
      </div>

      {data.prerequisites.length ? (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400">
            Learn before
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {data.prerequisites.map((skill) => (
              <li key={skill.id}>
                <Link
                  to={'/skills/' + skill.id}
                  className="rounded-full border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs text-ink-200 hover:border-brand-500 hover:text-brand-200"
                >
                  {skill.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {data.unlocks.length ? (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-400">
            Opens up
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {data.unlocks.map((skill) => (
              <li key={skill.id}>
                <Link
                  to={'/skills/' + skill.id}
                  className="rounded-full border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs text-ink-200 hover:border-brand-500 hover:text-brand-200"
                >
                  {skill.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Link to={'/skills/' + data.id} className="link inline-block text-sm">
        Open full skill page
      </Link>
    </div>
  )
}

/** @param {{ node: import('../../api/shapes.js').GraphNode|null }} props */
export function NodeDetailPanel({ node }) {
  if (!node) {
    return (
      <div className="card">
        <h2 className="text-sm font-semibold text-ink-50">Nothing selected</h2>
        <p className="mt-2 text-sm text-ink-400">
          Click any node to inspect it. Hovering highlights its immediate neighbourhood; drag to
          rearrange, scroll to zoom.
        </p>
      </div>
    )
  }

  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-400">
          {node.type}
        </span>
      </div>

      {node.type === 'Skill' ? (
        <SkillPanel skillId={node.id} />
      ) : node.type === 'JobRole' ? (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-ink-50">{node.label}</h3>
          <div className="flex flex-wrap gap-3 text-sm">
            <Link className="link" to={'/roles/' + node.id}>
              Role details
            </Link>
            <Link className="link" to={'/roles/' + node.id + '/skill-tree'}>
              Skill tree
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-base font-semibold text-ink-50">{node.label}</h3>
          <p className="text-sm text-ink-400">
            {node.type === 'User'
              ? 'That is you. Every HAS_SKILL and TARGETS edge points away from this node.'
              : 'A technology used by the skills it connects to.'}
          </p>
        </div>
      )}
    </div>
  )
}
