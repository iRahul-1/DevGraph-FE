import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/authContext.js'
import { ApiError } from '../../lib/errors.js'
import { validateLogin } from '../../lib/validation.js'
import { Button, Field } from '../../components/ui.jsx'
import { AuthShell } from './AuthShell.jsx'

export function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/dashboard'

  const [values, setValues] = useState({ email: '', password: '' })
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

    const clientErrors = validateLogin(values)
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors)
      return
    }

    setSubmitting(true)
    try {
      await signIn({ email: values.email.trim(), password: values.password })
      navigate(from, { replace: true })
    } catch (err) {
      // A 401 covers a wrong password AND an unknown email. The backend returns an
      // identical message on purpose; never reveal which half was wrong.
      if (err instanceof ApiError && err.status === 401) {
        setFormError('Invalid email or password.')
      } else if (err instanceof ApiError && err.details) {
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
      title="Sign in"
      subtitle="Pick up where you left off."
      footer={
        <>
          New here?{' '}
          <Link className="link" to="/register">
            Create an account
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
          autoComplete="current-password"
          value={values.password}
          onChange={update('password')}
          error={errors.password}
          placeholder="********"
        />

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {submitting ? 'Signing in' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
