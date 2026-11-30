import { createContext, useContext } from 'react'

import type { AuthProfile, Role } from './api'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

export interface AuthContextValue {
  status: AuthStatus
  employee: AuthProfile | null
  login: (username: string, password: string) => Promise<AuthProfile>
  logout: () => void
  hasRole: (...roles: Role[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth deve ser usado dentro de <AuthProvider>.')
  }
  return value
}
