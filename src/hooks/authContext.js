import { createContext, useContext } from 'react'

/** Populated by AuthProvider in useAuth.jsx. */
export const AuthContext = createContext(null)

/**
 * @returns {{ user: import('../api/shapes.js').AuthUser|null, isAuthenticated: boolean,
 *   signIn: (credentials: { email: string, password: string }) => Promise<any>,
 *   signUp: (payload: { name: string, email: string, password: string }) => Promise<any>,
 *   signOut: (options?: { silent?: boolean }) => void }}
 */
export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside an AuthProvider')
  return context
}
