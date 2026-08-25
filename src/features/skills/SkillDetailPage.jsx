import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSkill } from '../../hooks/useSkills.js'
import { useAddSkill, useProfile, useRemoveSkill } from '../../hooks/useProfile.js'
import { ApiError } from '../../lib/errors.js'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../components/ui.jsx'
import { ResourceLink } from '../../components/ResourceLink.jsx'

/**
 * prerequisites = learn before, unlocks = becomes available after. Both are links: moving
 * between related skills is the point of the product, not a detail.
 */
function RelatedSkills({ title, hint, skills, emptyLabel }) {
  return (
    <section className="card">
      <h2 className="text-sm font-semibold text-ink-50">{title}</h2>
      <p className="mt-0.5 text-xs text-ink-400">{hint}</p>
      {skills.length ? (
        <ul className="mt-3 space-y-2">
          {skills.map((skill) => (
            <li key={skill.id}>
              <Link
                to={'/skills/' + skill.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-ink-800 bg-ink-900/40 px-3 py-2 transition-colors hover:border-brand-600 hover:bg-ink-800/50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink-100">
                    {skill.name}
                  </span>
                  <span className="block truncate text-xs text-ink-500">{skill.category}</span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0 text-ink-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-ink-500">{emptyLabel}</p>
      )}
    </section>
  )
}

export function SkillDetailPage() {
  const { skillId } = useParams()
  const skillQuery = useSkill(skillId)
  const profileQuery = useProfile()
  const addSkill = useAddSkill()
  const removeSkill = useRemoveSkill()
  const [busy, setBusy] = useState(false)
  const [mutationError, setMutationError] = useState(null)

  const owned = useMemo(
    () => (profileQuery.data?.skills || []).some((s) => s.id === skillId),
    [profileQuery.data, skillId],
  )

  if (skillQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-56 lg:col-span-2" />
          <Skeleton className="h-56" />
        </div>
      </div>
    )
  }

  if (skillQuery.isError) {
    // A 404 here is a bad id in the URL, not a crash.
    if (skillQuery.error instanceof ApiError && skillQuery.error.isNotFound) {
      return (
        <EmptyState
          title="No such skill"
          description={'Nothing in the catalogue has the id "' + skillId + '".'}
          action={
            <Link className="link" to="/skills">
              Back to all skills
            </Link>
          }
        />
      )
    }
    return <ErrorState error={skillQuery.error} onRetry={skillQuery.refetch} />
  }

  const skill = skillQuery.data

  const onToggle = async () => {
    setMutationError(null)
    setBusy(true)
    try {
      if (owned) await removeSkill.mutateAsync(skill.id)
      else await addSkill.mutateAsync(skill)
    } catch (err) {
      setMutationError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
        <Link to="/skills" className="hover:text-ink-300">
          Skills
        </Link>
        <span className="px-2">/</span>
        <span className="text-ink-300">{skill.name}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-ink-50">{skill.name}</h1>
            <Badge tone="brand">{skill.category}</Badge>
            {owned ? <Badge tone="success">In your skills</Badge> : null}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">{skill.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={'/learning-path?to=' + skill.id}>
            <Button variant="ghost">Path to here</Button>
          </Link>
          <Button variant={owned ? 'secondary' : 'primary'} loading={busy} onClick={onToggle}>
            {owned ? 'Remove from my skills' : 'I know this'}
          </Button>
        </div>
      </header>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <RelatedSkills
          title="Learn before"
          hint="Prerequisites - these come first in the graph."
          skills={skill.prerequisites}
          emptyLabel="Nothing required first. This is a good entry point."
        />
        <RelatedSkills
          title="Opens up"
          hint="Skills that become available once you have this one."
          skills={skill.unlocks}
          emptyLabel="Nothing depends on this one yet."
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="text-sm font-semibold text-ink-50">Resources</h2>
          <p className="mt-0.5 text-xs text-ink-400">External material that teaches this skill.</p>
          {skill.resources.length ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {skill.resources.map((resource) => (
                <ResourceLink key={resource.id} resource={resource} />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-ink-500">No resources linked to this skill yet.</p>
          )}
        </section>

        <section className="card">
          <h2 className="text-sm font-semibold text-ink-50">Technologies</h2>
          <p className="mt-0.5 text-xs text-ink-400">What this skill is used with.</p>
          {skill.technologies.length ? (
            <ul className="mt-3 space-y-2">
              {skill.technologies.map((tech) => (
                <li
                  key={tech.id}
                  className="rounded-lg border border-ink-800 bg-ink-900/40 px-3 py-2"
                  title={tech.description}
                >
                  <span className="text-sm text-ink-100">{tech.name}</span>
                  {tech.description ? (
                    <span className="mt-0.5 block line-clamp-2 text-xs text-ink-500">
                      {tech.description}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-500">No technologies linked.</p>
          )}
        </section>
      </div>
    </div>
  )
}
