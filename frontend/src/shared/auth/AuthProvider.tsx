import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { fetchCurrentProfile, requestTokens, type AuthProfile, type Role } from './api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { UNAUTHORIZED_EVENT, clearTokens, getAccessToken, storeTokens } from './tokens'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [employee, setEmployee] = useState<AuthProfile | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() =>
    getAccessToken() ? 'loading' : 'anonymous',
  )

  const logout = useCallback(() => {
    clearTokens()
    setEmployee(null)
    setStatus('anonymous')
  }, [])

  useEffect(() => {
    if (!getAccessToken()) {
      return
    }
    let active = true
    fetchCurrentProfile()
      .then((profile) => {
        if (active) {
          setEmployee(profile)
          setStatus('authenticated')
        }
      })
      .catch(() => {
        if (active) {
          logout()
        }
      })
    return () => {
      active = false
    }
  }, [logout])

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, logout)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, logout)
  }, [logout])

  const login = useCallback(
    async (username: string, password: string) => {
      const tokens = await requestTokens(username, password)
      storeTokens(tokens.access, tokens.refresh)
      try {
        const profile = await fetchCurrentProfile()
        setEmployee(profile)
        setStatus('authenticated')
        return profile
      } catch (error) {
        logout()
        throw error
      }
    },
    [logout],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      employee,
      login,
      logout,
      hasRole: (...roles: Role[]) => employee !== null && roles.includes(employee.role),
    }),
    [status, employee, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
