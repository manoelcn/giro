import { apiRequest } from '../api/client'

export type Role = 'MANAGER' | 'ATTENDANT' | 'CUSTOMER'

export interface EmployeeProfile {
  role: 'MANAGER' | 'ATTENDANT'
  employee_id: number
  user_id: number
  full_name: string
  email: string
  role_label: string
  branch_id: number
  customer_id?: never
}

export interface CustomerProfile {
  role: 'CUSTOMER'
  customer_id: number
  user_id: number
  full_name: string
  email: string
  role_label: string
  employee_id?: never
  branch_id?: never
}

export type AuthProfile = EmployeeProfile | CustomerProfile

interface TokenPair {
  access: string
  refresh: string
}

interface CustomerRegistrationInput {
  full_name: string
  national_id: string
  email: string
  phone: string
  birth_date: string
  licenses: Array<{
    number: string
    category: 'A' | 'B' | 'AB' | 'C' | 'D' | 'E'
    expires_on: string
  }>
  password: string
}

export function requestTokens(username: string, password: string): Promise<TokenPair> {
  return apiRequest<TokenPair>('/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  })
}

export function registerCustomer(
  input: CustomerRegistrationInput,
): Promise<{ profile: CustomerProfile }> {
  return apiRequest<{ profile: CustomerProfile }>('/auth/customer/register/', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function fetchCurrentProfile(): Promise<AuthProfile> {
  return apiRequest<AuthProfile>('/auth/me/')
}
