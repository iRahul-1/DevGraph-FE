import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useProfile, useAddSkill, useSetTargetRole } from '../../hooks/useProfile.js'
import { useRole, useRoles } from '../../hooks/useRoles.js'
import { useSkills } from '../../hooks/useSkills.js'
import { filterSkills, groupByCategory } from '../../lib/skillIndex.js'
import { Button, ErrorState, Skeleton } from '../../components/ui.jsx'
import { cx } from '../../lib/cx.js'

function RoleCard({ role, selected, onSelect }) {
  // The required-skill count needs the role detail endpoint; it loads per card and simply
  // omits the count until it arrives rather than blocking the list.
  const { data } = useRole(role.id)
  return (
    <button
      type="button"
      onClick={() => onSelect(role.id)}
      aria-pressed={selected}
      className={cx(
        'flex h-full flex-col rounded-xl border p-5 text-left transition-colors',
        selected
          ? 'border-brand-500 bg-brand-900/30 ring-1 ring-brand-500'
          : 'border-ink-800 bg-ink-900/50 hover:border-ink-600 hover:bg-ink-800/50',
      )}
    >
      <span className="text-base font-semibold text-ink-50">{role.name}</span>
      <span className="mt-2 line-clamp-3 flex-1 text-sm text-ink-400">{role.description}</span>
      <span className="mt-4 text-xs font-medium text-brand-300">
        {data ? data.requiredSkills.length + ' required skills' : 'Loading skills...'}
      </span>
    </button>
  )
}

function StepHeader({ step, total, title, description }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-300">
        Step {step} of {total}
      </p>
      <h1 className="mt-1 text-2xl font-semibold text-ink-50">{title}</h1>
      <p className="mt-1 text-sm text-ink-400">{description}</p>
    </div>
  )
}

export function OnboardingPage() {
  const navigate = useNavigate()
  const profileQuery = useProfile()
  const rolesQuery = useRoles()
  const skillsQuery = useSkills()
  const setTargetRole = useSetTargetRole()
  const addSkill = useAddSkill()

  const [step, setStep] = useState(1)
  const [selectedRoleId, setSelectedRoleId] = useState(null)
  const [selectedSkillIds, setSelectedSkillIds] = useState(() => new Set())
  const [search, setSearch] = useState('')
  const [submitError, setSubmitError] = useState(null)
  const [saving, setSaving] = useState(false)

  // Pre-tick whatever the user already has, so re-entering the flow is not destructive.
  useEffect(() => {
    if (profileQuery.data?.skills?.length) {
      setSelectedSkillIds(new Set(profileQuery.data.skills.map((s) => s.id)))
    }
  }, [profileQuery.data])

  const categories = useMemo(
    () => groupByCategory(filterSkills(skillsQuery.data, search)),
    [skillsQuery.data, search],
  )

  if (profileQuery.isPending) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Skeleton className="h-8 w-64" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    )
  }

  // A user who already has a target role has no reason to be here.
  if (profileQuery.data?.targetRole) return <Navigate to="/dashboard" replace />

  const toggleSkill = (skillId) => {
    setSelectedSkillIds((prev) => {
      const next = new Set(prev)
      if (next.has(skillId)) next.delete(skillId)
      else next.add(skillId)
      return next
    })
  }

  const onChooseRole = async () => {
    if (!selectedRoleId) return
    setSubmitError(null)
    setSaving(true)
    try {
      await setTargetRole.mutateAsync(selectedRoleId)
      setStep(2)
    } catch (err) {
      setSubmitError(err)
    } finally {
      setSaving(false)
    }
  }

  const onFinish = async () => {
    setSubmitError(null)
    setSaving(true)
    const alreadyHave = new Set((profileQuery.data?.skills || []).map((s) => s.id))
    const toAdd = [...selectedSkillIds].filter((id) => !alreadyHave.has(id))
    try {
      // POST is idempotent, so these can be fired without checking server state first.
      for (const skillId of toAdd) {
        await addSkill.mutateAsync(skillId)
      }
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setSubmitError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      {step === 1 ? (
        <>
          <StepHeader
            step={1}
            total={2}
            title="Which role are you working toward?"
            description="Your gap, your ordered next steps, and the graph are all derived from this."
          />

          {rolesQuery.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40" />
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
                  selected={selectedRoleId === role.id}
                  onSelect={setSelectedRoleId}
                />
              ))}
            </div>
          )}

          {submitError ? <ErrorState className="mt-6" error={submitError} /> : null}

          <div className="mt-8 flex justify-end">
            <Button size="lg" disabled={!selectedRoleId} loading={saving} onClick={onChooseRole}>
              Continue
            </Button>
          </div>
        </>
      ) : (
        <>
          <StepHeader
            step={2}
            total={2}
            title="What do you already know?"
            description="Tick everything you are comfortable with. You can change this any time."
          />

          <div className="mb-5 flex flex-wrap items-center gap-3">
            <input
              type="search"
              className="input max-w-sm"
              placeholder="Search skills or categories"
              aria-label="Search skills"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <span className="text-sm text-ink-400">{selectedSkillIds.size} selected</span>
          </div>

          {skillsQuery.isPending ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : skillsQuery.isError ? (
            <ErrorState error={skillsQuery.error} onRetry={skillsQuery.refetch} />
          ) : categories.length === 0 ? (
            <p className="text-sm text-ink-400">No skills match that search.</p>
          ) : (
            <div className="space-y-6">
              {categories.map(({ category, skills }) => (
                <fieldset key={category}>
                  <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-400">
                    {category}
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {skills.map((skill) => {
                      const checked = selectedSkillIds.has(skill.id)
                      return (
                        <label
                          key={skill.id}
                          title={skill.description}
                          className={cx(
                            'cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors',
                            checked
                              ? 'border-brand-500 bg-brand-900/40 text-brand-100'
                              : 'border-ink-700 bg-ink-900/50 text-ink-200 hover:border-ink-500',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={() => toggleSkill(skill.id)}
                          />
                          {skill.name}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          )}

          {submitError ? <ErrorState className="mt-6" error={submitError} /> : null}

          <div className="mt-8 flex justify-between gap-3">
            <Button variant="ghost" onClick={() => setStep(1)} disabled={saving}>
              Back
            </Button>
            <div className="flex gap-3">
              <Button
                variant="secondary"
                onClick={() => navigate('/dashboard', { replace: true })}
                disabled={saving}
              >
                Skip for now
              </Button>
              <Button size="lg" loading={saving} onClick={onFinish}>
                Go to dashboard
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
