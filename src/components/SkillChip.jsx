import { Link } from 'react-router-dom'
import { cx } from '../lib/cx.js'

/**
 * A skill chip that is a link when the skill resolves to an id and a plain chip when it does
 * not. skill-gap and ai.recommendedSkills give names only, so an unresolvable name is an
 * expected case, not a bug - it degrades to a non-clickable chip.
 *
 * @param {{ name: string, skillId?: string|null, onRemove?: () => void, removing?: boolean,
 *           tone?: 'neutral'|'brand'|'muted', className?: string }} props
 */
export function SkillChip({
  name,
  skillId,
  onRemove,
  removing = false,
  tone = 'neutral',
  className,
}) {
  const tones = {
    neutral: 'border-ink-700 bg-ink-800/70 text-ink-100',
    brand: 'border-brand-700 bg-brand-900/40 text-brand-100',
    muted: 'border-ink-800 bg-ink-900/60 text-ink-300',
  }

  const base = cx(
    'inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors',
    tones[tone],
    removing && 'opacity-50',
    className,
  )

  const label = <span className="truncate">{name}</span>

  return (
    <span className={cx(base, skillId && 'hover:border-brand-500')}>
      {skillId ? (
        <Link
          to={'/skills/' + skillId}
          className="truncate rounded focus-visible:ring-offset-0 hover:text-brand-200"
          title={'Open ' + name}
        >
          {name}
        </Link>
      ) : (
        label
      )}
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={removing}
          aria-label={'Remove ' + name}
          className="-mr-1 rounded-full p-0.5 text-ink-400 hover:bg-ink-700 hover:text-ink-100 disabled:cursor-not-allowed"
        >
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            <path d="M6.3 5 5 6.3 8.7 10 5 13.7 6.3 15 10 11.3 13.7 15 15 13.7 11.3 10 15 6.3 13.7 5 10 8.7z" />
          </svg>
        </button>
      ) : null}
    </span>
  )
}

/**
 * Renders a list of skill NAMES, resolving each through the catalogue index.
 * Input order is preserved exactly - for missingSkills that order is the backend's
 * topological sort and carries the meaning.
 *
 * @param {{ names: string[], index: Map<string, import('../api/shapes.js').Skill>,
 *           tone?: string, className?: string, emptyLabel?: string }} props
 */
export function SkillNameList({ names, index, tone = 'neutral', className, emptyLabel }) {
  if (!names.length) {
    return emptyLabel ? <p className="text-sm text-ink-400">{emptyLabel}</p> : null
  }
  return (
    <ul className={cx('flex flex-wrap gap-2', className)}>
      {names.map((name) => (
        <li key={name}>
          <SkillChip
            name={name}
            skillId={index.get(name.trim().toLowerCase())?.id ?? null}
            tone={tone}
          />
        </li>
      ))}
    </ul>
  )
}
