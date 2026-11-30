import { apiRequest } from '../api/client'

export type Role = 'MANAGER' | 'ATTENDANT'

export interface EmployeeProfile {
  employee_id: number
  user_id: number
  full_name: string
  email: string
  role: Role
  role_label: string
  branch_id: number
}

interface TokenPair {
  access: string
  refresh: string
}

export function requestTokens(username: string, password: string): Promise<TokenPair> {
  return apiRequest<TokenPair>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function fetchCurrentEmployee(): Promise<EmployeeProfile> {
  return apiRequest<EmployeeProfile>('/auth/me/')
}
