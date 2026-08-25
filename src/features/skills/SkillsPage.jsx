import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSkills } from '../../hooks/useSkills.js'
import { useAddSkill, useProfile, useRemoveSkill } from '../../hooks/useProfile.js'
import { filterSkills, groupByCategory } from '../../lib/skillIndex.js'
import { Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'
import { cx } from '../../lib/cx.js'

function SkillCard({ skill, owned, busy, onToggle }) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-ink-800 bg-ink-900/50 p-4 transition-colors hover:border-ink-600">
      <div className="flex items-start justify-between gap-3">
        <Link
          to={'/skills/' + skill.id}
          className="text-sm font-semibold text-ink-50 hover:text-brand-300"
        >
          {skill.name}
        </Link>
        {owned ? (
          <span className="shrink-0 rounded-md border border-emerald-800 bg-emerald-950/50 px-2 py-0.5 text-xs text-emerald-300">
            You have this
          </span>
        ) : null}
      </div>
      <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-ink-400">
        {skill.description}
      </p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <Link to={'/skills/' + skill.id} className="text-xs text-brand-300 hover:text-brand-200">
          Prerequisites and more
        </Link>
        <Button
          variant={owned ? 'ghost' : 'secondary'}
          size="sm"
          loading={busy}
          onClick={() => onToggle(skill)}
        >
          {owned ? 'Remove' : 'I know this'}
        </Button>
      </div>
    </div>
  )
}

export function SkillsPage() {
  const skillsQuery = useSkills()
  const profileQuery = useProfile()
  const addSkill = useAddSkill()
  const removeSkill = useRemoveSkill()

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [busyId, setBusyId] = useState(null)
  const [mutationError, setMutationError] = useState(null)

  const ownedIds = useMemo(
    () => new Set((profileQuery.data?.skills || []).map((s) => s.id)),
    [profileQuery.data],
  )

  const allCategories = useMemo(
    () => ['All', ...groupByCategory(skillsQuery.data).map((group) => group.category)],
    [skillsQuery.data],
  )

  const groups = useMemo(() => {
    const searched = filterSkills(skillsQuery.data, search)
    const scoped = category === 'All' ? searched : searched.filter((s) => s.category === category)
    return groupByCategory(scoped)
  }, [skillsQuery.data, search, category])

  const onToggle = async (skill) => {
    setMutationError(null)
    setBusyId(skill.id)
    try {
      if (ownedIds.has(skill.id)) await removeSkill.mutateAsync(skill.id)
      else await addSkill.mutateAsync(skill)
    } catch (err) {
      setMutationError(err)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-ink-50">Skills</h1>
        <p className="mt-1 text-sm text-ink-400">
          The full catalogue, grouped by category. Open any skill to see what it needs and what it
          opens up.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className="input max-w-sm"
          placeholder="Search by name, category or description"
          aria-label="Search skills"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
          {allCategories.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setCategory(name)}
              aria-pressed={category === name}
              className={cx(
                'rounded-full border px-3 py-1 text-xs transition-colors',
                category === name
                  ? 'border-brand-500 bg-brand-900/50 text-brand-100'
                  : 'border-ink-700 bg-ink-900/50 text-ink-300 hover:border-ink-500',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      {skillsQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : skillsQuery.isError ? (
        <ErrorState error={skillsQuery.error} onRetry={skillsQuery.refetch} />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No skills match"
          description="Try a different search term, or clear the category filter."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearch('')
                setCategory('All')
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {groups.map(({ category: groupName, skills }) => (
            <section key={groupName}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-400">
                {groupName}
                <span className="ml-2 text-ink-600">{skills.length}</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {skills.map((skill) => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    owned={ownedIds.has(skill.id)}
                    busy={busyId === skill.id}
                    onToggle={onToggle}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
