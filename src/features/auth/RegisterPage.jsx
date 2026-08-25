import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/authContext.js'
import { ApiError } from '../../lib/errors.js'
import { validateRegister } from '../../lib/validation.js'
import { Button, Field } from '../../components/ui.jsx'
import { AuthShell } from './AuthShell.jsx'

export function RegisterPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()

  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const update = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setFormError(null)

    const clientErrors = validateRegister(values)
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)
    try {
      // signUp registers and then logs in: register returns 201 with no token.
      await signUp({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      })
      navigate('/onboarding', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) {
        setErrors({ email: 'Email already registered.' })
      } else if (err instanceof ApiError && err.details) {
        // 400 VALIDATION_FAILED carries a details map keyed by field name.
        setErrors(err.details)
      } else {
        setFormError(err instanceof Error ? err.message : 'Something went wrong.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Map your skills against the role you want."
      footer={
        <>
          Already have an account?{' '}
          <Link className="link" to="/login">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-2 text-sm text-red-200"
          >
            {formError}
          </div>
        ) : null}

        <Field
          label="Name"
          name="name"
          autoComplete="name"
          value={values.name}
          onChange={update('name')}
          error={errors.name}
          placeholder="Ada Lovelace"
        />

        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={values.email}
          onChange={update('email')}
          error={errors.email}
          placeholder="you@example.com"
        />

        <Field
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          value={values.password}
          onChange={update('password')}
          error={errors.password}
          hint="8 to 128 characters."
          placeholder="********"
        />

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {submitting ? 'Creating account' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  )
}
