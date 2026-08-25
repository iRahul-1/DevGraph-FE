import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AuthContext } from './authContext.js'
import { login as loginRequest, registerAndLogin } from '../api/auth.js'
import { setUnauthorizedHandler } from '../api/client.js'
import {
  clearAuth,
  getStoredUser,
  getToken,
  isTokenExpired,
  setStoredUser,
  setToken,
} from '../lib/authStorage.js'

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // A stored-but-expired token is treated as no session at all, so the app does not flash a
  // protected screen before the first 401 comes back.
  const [user, setUser] = useState(() => {
    const token = getToken()
    if (!token || isTokenExpired(token)) {
      if (token) clearAuth()
      return null
    }
    return getStoredUser()
  })

  const signOut = useCallback(
    (options = {}) => {
      clearAuth()
      setUser(null)
      queryClient.clear()
      if (!options.silent) navigate('/login', { replace: true })
    },
    [navigate, queryClient],
  )

  // There is no refresh endpoint: any 401 from a protected route ends the session.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      queryClient.clear()
      navigate('/login', { replace: true })
    })
    return () => setUnauthorizedHandler(null)
  }, [navigate, queryClient])

  const applySession = useCallback(
    (session) => {
      setToken(session.token)
      setStoredUser(session.user)
      setUser(session.user)
      queryClient.clear()
      return session.user
    },
    [queryClient],
  )

  const signIn = useCallback(
    async (credentials) => applySession(await loginRequest(credentials)),
    [applySession],
  )

  // Register returns 201 with no token, so the login call is chained here rather than
  // leaving each caller to remember it.
  const signUp = useCallback(
    async (payload) => applySession(await registerAndLogin(payload)),
    [applySession],
  )

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), signIn, signUp, signOut }),
    [user, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
