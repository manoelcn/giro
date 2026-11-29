import { Navigate, Route, Routes } from 'react-router-dom'

import { RequireAuth } from '../../shared/auth/RequireAuth'
import { EmployeesPage } from './pages/EmployeesPage'

export function AccountRoutes() {
  return (
    <RequireAuth roles={['MANAGER']}>
      <Routes>
        <Route element={<EmployeesPage />} path="employees" />
        <Route element={<Navigate replace to="/accounts/employees" />} path="*" />
      </Routes>
    </RequireAuth>
  )
}
