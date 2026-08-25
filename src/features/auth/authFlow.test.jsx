import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../../hooks/useAuth.jsx'
import { LoginPage } from './LoginPage.jsx'
import { RegisterPage } from './RegisterPage.jsx'
import { renderWithProviders } from '../../test/utils.jsx'
import { clearAuth, getToken } from '../../lib/authStorage.js'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const LOGIN_OK = {
  token: 'eyJhbGciOiJIUzUxMiJ9.signed.token',
  user: { id: 'user-1', name: 'Rahul Kewat', email: 'rahul@example.com' },
}

const renderAuth = (initialRoute) =>
  renderWithProviders(
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/onboarding" element={<h1>Onboarding</h1>} />
        <Route path="/dashboard" element={<h1>Dashboard</h1>} />
      </Routes>
    </AuthProvider>,
    { route: initialRoute },
  )

afterEach(() => {
  clearAuth()
})

describe('login', () => {
  it('stores the token and lands on the dashboard', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(LOGIN_OK))
    vi.stubGlobal('fetch', fetchMock)

    renderAuth('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'rahul@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(getToken()).toBe(LOGIN_OK.token)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/api/auth/login')
    expect(JSON.parse(init.body)).toEqual({
      email: 'rahul@example.com',
      password: 'Password@123',
    })
  })

  it('shows one neutral message on a 401 and never says which field was wrong', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(json({ error: 'UNAUTHORIZED', message: 'Invalid credentials.' }, 401)),
    )

    renderAuth('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'rahul@example.com')
    await user.type(screen.getByLabelText('Password'), 'WrongPassword1')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid email or password.')
    expect(alert.textContent).not.toMatch(/email is|password is|unknown|not found/i)
    expect(getToken()).toBeNull()
  })

  it('validates client-side before touching the network', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderAuth('/login')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Password'), 'Password@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByText('Email must be a valid address.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('register', () => {
  it('chains register into login, because register returns 201 with no token', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ message: 'Registration successful' }, 201))
      .mockResolvedValueOnce(json(LOGIN_OK))
    vi.stubGlobal('fetch', fetchMock)

    renderAuth('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Name'), 'Rahul Kewat')
    await user.type(screen.getByLabelText('Email'), 'rahul@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password@123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(await screen.findByRole('heading', { name: 'Onboarding' })).toBeInTheDocument()

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(fetchMock.mock.calls[0][0]).toContain('/api/auth/register')
    expect(fetchMock.mock.calls[1][0]).toContain('/api/auth/login')
    expect(getToken()).toBe(LOGIN_OK.token)
  })

  it('maps a 409 onto the email field', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ error: 'CONFLICT', message: 'Email already in use.' }, 409)),
    )

    renderAuth('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Name'), 'Rahul Kewat')
    await user.type(screen.getByLabelText('Email'), 'taken@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password@123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    const message = await screen.findByText('Email already registered.')
    expect(message).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('maps the 400 details object onto per-field errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        json(
          {
            error: 'VALIDATION_FAILED',
            message: 'One or more fields are invalid.',
            details: { password: 'Password must be between 8 and 128 characters.' },
          },
          400,
        ),
      ),
    )

    renderAuth('/register')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Name'), 'Rahul Kewat')
    await user.type(screen.getByLabelText('Email'), 'rahul@example.com')
    await user.type(screen.getByLabelText('Password'), 'Password@123')
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(
      await screen.findByText('Password must be between 8 and 128 characters.'),
    ).toBeInTheDocument()
  })
})
