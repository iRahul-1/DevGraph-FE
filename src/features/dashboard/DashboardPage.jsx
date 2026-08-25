import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useProfile, useRemoveSkill, useSkillGap } from '../../hooks/useProfile.js'
import { useSkillIndex } from '../../hooks/useSkills.js'
import { Button, EmptyState, ErrorState, SectionHeading, Skeleton } from '../../components/ui.jsx'
import { cx } from '../../lib/cx.js'
import { SkillChip } from '../../components/SkillChip.jsx'
import { ProgressRing } from '../../components/ProgressRing.jsx'
import { AiAssistantPanel } from '../ai/AiAssistantPanel.jsx'

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  )
}

/**
 * missingSkills is already topologically sorted server-side: prerequisites first. It is
 * rendered as an ordered stepper in exactly the order it arrives - sorting it any other way
 * would destroy the meaning.
 */
function NextSteps({ names, index }) {
  if (!names.length) {
    return (
      <EmptyState
        icon="*"
        title="No gaps left"
        description="You already have every skill this role requires. Try a more advanced target role."
        action={
          <Link className="link" to="/roles">
            Browse roles
          </Link>
        }
      />
    )
  }

  return (
    <ol aria-label="Your next steps" className="relative space-y-3 border-l border-ink-800 pl-6">
      {names.map((name, position) => {
        const skill = index.get(name.trim().toLowerCase()) ?? null
        return (
          <li key={name} className="relative">
            <span
              aria-hidden="true"
              className={cx(
                'absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold',
                position === 0
                  ? 'border-brand-500 bg-brand-600 text-white'
                  : 'border-ink-700 bg-ink-900 text-ink-300',
              )}
            >
              {position + 1}
            </span>
            <div className="rounded-lg border border-ink-800 bg-ink-900/40 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  {skill ? (
                    <Link
                      to={'/skills/' + skill.id}
                      className="font-medium text-ink-50 hover:text-brand-300"
                    >
                      {name}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink-50">{name}</span>
                  )}
                  {skill ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-400">
                      {skill.category} - {skill.description}
                    </p>
                  ) : null}
                </div>
                {position === 0 ? (
                  <span className="rounded-md border border-brand-700 bg-brand-900/50 px-2 py-0.5 text-xs font-medium text-brand-200">
                    Start here
                  </span>
                ) : null}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function DashboardPage() {
  const profileQuery = useProfile()
  const gapQuery = useSkillGap()
  const { index } = useSkillIndex()
  const removeSkill = useRemoveSkill()
  const [removingId, setRemovingId] = useState(null)
  const [mutationError, setMutationError] = useState(null)

  if (profileQuery.isPending || gapQuery.isPending) return <DashboardSkeleton />

  if (profileQuery.isError) {
    return <ErrorState error={profileQuery.error} onRetry={profileQuery.refetch} />
  }

  const profile = profileQuery.data
  const gap = gapQuery.data ?? { targetRole: null, currentSkills: [], missingSkills: [] }

  const onRemove = async (skillId) => {
    setMutationError(null)
    setRemovingId(skillId)
    try {
      await removeSkill.mutateAsync(skillId)
    } catch (err) {
      setMutationError(err)
    } finally {
      setRemovingId(null)
    }
  }

  // targetRole is null until the user picks one - the default state of a new account.
  if (!profile.targetRole) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-ink-50">Hi {profile.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-ink-400">
            Pick a target role and DevGraph works out what to learn, in order.
          </p>
        </div>

        <EmptyState
          icon="->"
          title="No target role yet"
          description="Your gap, your ordered next steps, and the graph view are all derived from the role you are aiming at."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/onboarding">
                <Button>Choose a target role</Button>
              </Link>
              <Link to="/roles">
                <Button variant="secondary">Browse roles first</Button>
              </Link>
            </div>
          }
        />

        {profile.skills.length ? (
          <section className="card">
            <SectionHeading
              title="Skills you have"
              description="These carry over once you pick a role."
            />
            <ul className="flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <li key={skill.id}>
                  <SkillChip
                    name={skill.name}
                    skillId={skill.id}
                    removing={removingId === skill.id}
                    onRemove={() => onRemove(skill.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <AiAssistantPanel />
      </div>
    )
  }

  const haveCount = gap.currentSkills.length
  const totalCount = gap.currentSkills.length + gap.missingSkills.length

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-300">
            Target role
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-ink-50">{profile.targetRole.name}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{profile.targetRole.description}</p>
        </div>
        <div className="flex gap-2">
          <Link to={'/roles/' + profile.targetRole.id}>
            <Button variant="ghost" size="sm">
              Role details
            </Button>
          </Link>
          <Link to="/roles">
            <Button variant="secondary" size="sm">
              Change role
            </Button>
          </Link>
        </div>
      </header>

      {mutationError ? <ErrorState error={mutationError} /> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card flex flex-wrap items-center gap-6">
            <ProgressRing current={haveCount} total={totalCount} />
            <div className="min-w-[12rem] flex-1">
              <h2 className="text-base font-semibold text-ink-50">Progress to this role</h2>
              <p className="mt-1 text-sm text-ink-400">
                {haveCount} of {totalCount} required skills covered.{' '}
                {gap.missingSkills.length
                  ? gap.missingSkills.length + ' to go, starting with ' + gap.missingSkills[0] + '.'
                  : 'Nothing left to learn for this role.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/graph">
                  <Button variant="secondary" size="sm">
                    See it in the graph
                  </Button>
                </Link>
                <Link to="/learning-path">
                  <Button variant="ghost" size="sm">
                    Plan a path
                  </Button>
                </Link>
              </div>
            </div>
          </section>

          <section className="card">
            <SectionHeading
              title="Your next steps"
              description="Ordered by the graph: prerequisites come first."
            />
            {gapQuery.isError ? (
              <ErrorState error={gapQuery.error} onRetry={gapQuery.refetch} />
            ) : (
              <NextSteps names={gap.missingSkills} index={index} />
            )}
          </section>

          <section className="card">
            <SectionHeading
              title="Skills you have"
              description="Remove anything you no longer want counted."
              action={
                <Link to="/skills">
                  <Button variant="ghost" size="sm">
                    Add skills
                  </Button>
                </Link>
              }
            />
            {profile.skills.length ? (
              <ul className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <li key={skill.id}>
                    <SkillChip
                      name={skill.name}
                      skillId={skill.id}
                      removing={removingId === skill.id}
                      onRemove={() => onRemove(skill.id)}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No skills recorded yet"
                description="Add what you already know so the gap reflects reality."
                action={
                  <Link to="/skills">
                    <Button size="sm">Browse the catalogue</Button>
                  </Link>
                }
              />
            )}
          </section>
        </div>

        <AiAssistantPanel className="lg:sticky lg:top-20 lg:self-start" />
      </div>
    </div>
  )
}
