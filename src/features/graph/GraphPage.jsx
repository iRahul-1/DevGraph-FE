import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMyGraph } from '../../hooks/useGraph.js'
import { useProfile } from '../../hooks/useProfile.js'
import { Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'
import { GraphExplorer } from '../../components/GraphExplorer.jsx'
import { NodeDetailPanel } from './NodeDetailPanel.jsx'

function GraphSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-72" />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Skeleton className="h-[560px]" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}

export function GraphPage() {
  const graphQuery = useMyGraph()
  const profileQuery = useProfile()
  const [selected, setSelected] = useState(null)

  if (graphQuery.isPending) return <GraphSkeleton />
  if (graphQuery.isError)
    return <ErrorState error={graphQuery.error} onRetry={graphQuery.refetch} />

  const graph = graphQuery.data
  const counts = graph.nodes.reduce((acc, node) => {
    acc[node.type] = (acc[node.type] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink-50">Your graph</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">
            {graph.nodes.length} nodes and {graph.relationships.length} relationships around you.
            Arrows follow meaning: HAS_SKILL and TARGETS point away from you, PREREQUISITE_OF points
            in learning order.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-ink-500">
          {['Skill', 'Technology', 'JobRole'].map((type) =>
            counts[type] ? (
              <span key={type}>
                {counts[type]} {type.toLowerCase()}
                {counts[type] === 1 ? '' : 's'}
              </span>
            ) : null,
          )}
        </div>
      </header>

      {graph.nodes.length <= 1 ? (
        <EmptyState
          title="Your graph is nearly empty"
          description="Pick a target role and add the skills you already have - the graph is built from those relationships."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/roles">
                <Button size="sm">Pick a target role</Button>
              </Link>
              <Link to="/skills">
                <Button variant="secondary" size="sm">
                  Add skills
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <GraphExplorer
            data={graph}
            selectedId={selected?.id ?? null}
            onSelectNode={setSelected}
          />
          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <NodeDetailPanel node={selected} />
            {profileQuery.data?.targetRole ? (
              <div className="card">
                <h2 className="text-sm font-semibold text-ink-50">Compare with the full role</h2>
                <p className="mt-2 text-sm text-ink-400">
                  This view is your neighbourhood. The role skill tree shows everything
                  {' ' + profileQuery.data.targetRole.name + ' '}
                  requires, whether or not you have it.
                </p>
                <Link
                  className="link mt-3 inline-block text-sm"
                  to={'/roles/' + profileQuery.data.targetRole.id + '/skill-tree'}
                >
                  Open the skill tree
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
