import { apiRequest } from '../../../shared/api/client'
import type { Role } from '../../../shared/auth/api'

export type Employee = {
  id: number
  user_id: number | null
  full_name: string
  email: string
  role: Role
  role_label: string
  branch_id: number
  is_active: boolean
}

export type EmployeeInput = {
  full_name: string
  email: string
  role: Role
  branch_id: number
  username: string
  password: string
}

export type EmployeeList = {
  count: number
  next: string | null
  results: Employee[]
}

export function listEmployees(): Promise<EmployeeList> {
  return apiRequest('/accounts/employees')
}

export function createEmployee(input: EmployeeInput): Promise<Employee> {
  return apiRequest('/accounts/employees', { method: 'POST', body: JSON.stringify(input) })
}

export function deactivateEmployee(id: number): Promise<Employee> {
  return apiRequest(`/accounts/employees/${id}`, { method: 'DELETE' })
}
