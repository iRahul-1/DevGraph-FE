import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ForceGraph2D from 'react-force-graph-2d'
import { Button } from './ui.jsx'
import { cx } from '../lib/cx.js'
import { EDGE_STYLES, EDGE_TYPES, NODE_COLORS, NODE_RADIUS, NODE_TYPES } from './graphStyles.js'

function useContainerSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = ref.current
    if (!element) return undefined
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect
      if (box) setSize({ width: Math.round(box.width), height: Math.round(box.height) })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}

function Legend({ nodeFilter, edgeFilter, onToggleNode, onToggleEdge }) {
  return (
    <div className="flex flex-col gap-4 text-xs sm:flex-row sm:flex-wrap sm:items-start sm:gap-8">
      <div>
        <p className="mb-2 font-semibold uppercase tracking-wide text-ink-400">Nodes</p>
        <div className="flex flex-wrap gap-1.5">
          {NODE_TYPES.map((node) => {
            const active = nodeFilter.has(node.type)
            return (
              <button
                key={node.type}
                type="button"
                onClick={() => onToggleNode(node.type)}
                aria-pressed={active}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors',
                  active
                    ? 'border-ink-600 bg-ink-800 text-ink-100'
                    : 'border-ink-800 bg-transparent text-ink-500 line-through',
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: node.color }}
                  aria-hidden="true"
                />
                {node.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 font-semibold uppercase tracking-wide text-ink-400">Relationships</p>
        <div className="flex flex-wrap gap-1.5">
          {EDGE_TYPES.map((edge) => {
            const active = edgeFilter.has(edge.type)
            return (
              <button
                key={edge.type}
                type="button"
                onClick={() => onToggleEdge(edge.type)}
                aria-pressed={active}
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors',
                  active
                    ? 'border-ink-600 bg-ink-800 text-ink-100'
                    : 'border-ink-800 bg-transparent text-ink-500 line-through',
                )}
              >
                <svg width="18" height="8" aria-hidden="true">
                  <line
                    x1="1"
                    y1="4"
                    x2="17"
                    y2="4"
                    stroke={edge.color}
                    strokeWidth="2"
                    strokeDasharray={edge.dash ? edge.dash.join(' ') : undefined}
                  />
                </svg>
                {edge.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/**
 * @param {{ data: import('../api/shapes.js').GraphData, onSelectNode?: (node: any) => void,
 *           selectedId?: string|null, height?: number }} props
 */
export function GraphExplorer({ data, onSelectNode, selectedId = null, height = 560 }) {
  const wrapRef = useRef(null)
  const graphRef = useRef(null)
  const { width } = useContainerSize(wrapRef)
  const [hoverId, setHoverId] = useState(null)

  const [nodeFilter, setNodeFilter] = useState(() => new Set(NODE_TYPES.map((n) => n.type)))
  const [edgeFilter, setEdgeFilter] = useState(() => new Set(EDGE_TYPES.map((e) => e.type)))

  // react-force-graph mutates the objects it is given (it writes x/y onto nodes and swaps
  // link endpoints for node references), so the query cache is never handed over directly.
  const graphData = useMemo(() => {
    const nodes = data.nodes
      .filter((node) => nodeFilter.has(node.type))
      .map((node) => ({ ...node }))
    const visible = new Set(nodes.map((node) => node.id))
    const links = data.relationships
      .filter(
        (rel) => edgeFilter.has(rel.type) && visible.has(rel.source) && visible.has(rel.target),
      )
      .map((rel) => ({ ...rel }))
    return { nodes, links }
  }, [data, nodeFilter, edgeFilter])

  const neighbourIds = useMemo(() => {
    const focus = hoverId || selectedId
    if (!focus) return null
    const ids = new Set([focus])
    for (const link of data.relationships) {
      if (link.source === focus) ids.add(link.target)
      if (link.target === focus) ids.add(link.source)
    }
    return ids
  }, [data.relationships, hoverId, selectedId])

  const toggle = (setter) => (value) =>
    setter((prev) => {
      const next = new Set(prev)
      if (next.has(value)) next.delete(value)
      else next.add(value)
      return next
    })

  const drawNode = useCallback(
    (node, ctx, globalScale) => {
      const radius = NODE_RADIUS[node.type] ?? 6
      const dimmed = neighbourIds ? !neighbourIds.has(node.id) : false
      const isFocus = node.id === selectedId

      ctx.globalAlpha = dimmed ? 0.2 : 1
      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI)
      ctx.fillStyle = NODE_COLORS[node.type] || '#94a3b8'
      ctx.fill()

      if (isFocus) {
        ctx.lineWidth = 2 / globalScale
        ctx.strokeStyle = '#ffffff'
        ctx.stroke()
      }

      // Labels only once zoomed in enough to read them, or for the focused node.
      if (globalScale > 1.1 || isFocus || node.type === 'User' || node.type === 'JobRole') {
        const fontSize = Math.max(10 / globalScale, 2.5)
        ctx.font = fontSize + 'px Inter, system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillStyle = dimmed ? '#475569' : '#e2e8f0'
        ctx.fillText(node.label, node.x, node.y + radius + 2)
      }
      ctx.globalAlpha = 1
    },
    [neighbourIds, selectedId],
  )

  const linkColor = useCallback(
    (link) => {
      const style = EDGE_STYLES[link.type]
      const base = style?.color || '#475569'
      if (!neighbourIds) return base
      const sourceId = typeof link.source === 'object' ? link.source.id : link.source
      const targetId = typeof link.target === 'object' ? link.target.id : link.target
      const related = neighbourIds.has(sourceId) && neighbourIds.has(targetId)
      return related ? base : 'rgba(71,85,105,0.25)'
    },
    [neighbourIds],
  )

  const zoomToFit = () => graphRef.current?.zoomToFit(400, 60)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Legend
          nodeFilter={nodeFilter}
          edgeFilter={edgeFilter}
          onToggleNode={toggle(setNodeFilter)}
          onToggleEdge={toggle(setEdgeFilter)}
        />
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={zoomToFit}>
            Fit to view
          </Button>
        </div>
      </div>

      <p className="text-xs text-ink-500 md:hidden">
        The graph is interactive but best viewed on a desktop screen - drag to pan, pinch to zoom.
      </p>

      <div ref={wrapRef} className="graph-canvas-wrap" style={{ height }}>
        {width > 0 ? (
          <ForceGraph2D
            ref={graphRef}
            graphData={graphData}
            width={width}
            height={height}
            backgroundColor="#0e1117"
            cooldownTicks={120}
            onEngineStop={zoomToFit}
            nodeId="id"
            nodeLabel={(node) => node.type + ': ' + node.label}
            nodeRelSize={6}
            nodeCanvasObject={drawNode}
            nodePointerAreaPaint={(node, color, ctx) => {
              ctx.fillStyle = color
              ctx.beginPath()
              ctx.arc(node.x, node.y, (NODE_RADIUS[node.type] ?? 6) + 3, 0, 2 * Math.PI)
              ctx.fill()
            }}
            linkColor={linkColor}
            linkWidth={(link) => (EDGE_STYLES[link.type]?.dash ? 1 : 1.4)}
            linkLineDash={(link) => EDGE_STYLES[link.type]?.dash || null}
            linkDirectionalArrowLength={4}
            linkDirectionalArrowRelPos={0.98}
            linkLabel={(link) => link.type}
            onNodeHover={(node) => setHoverId(node ? node.id : null)}
            onNodeClick={(node) => onSelectNode?.(node)}
            onBackgroundClick={() => onSelectNode?.(null)}
          />
        ) : null}
      </div>
    </div>
  )
}
