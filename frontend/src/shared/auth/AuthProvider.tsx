import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { fetchCurrentEmployee, requestTokens, type EmployeeProfile, type Role } from './api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'
import { UNAUTHORIZED_EVENT, clearTokens, getAccessToken, storeTokens } from './tokens'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [employee, setEmployee] = useState<EmployeeProfile | null>(null)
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
    fetchCurrentEmployee()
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
        const profile = await fetchCurrentEmployee()
        setEmployee(profile)
        setStatus('authenticated')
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
