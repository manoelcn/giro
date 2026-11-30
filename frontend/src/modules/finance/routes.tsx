import { Navigate, Route, Routes } from 'react-router-dom'

import { RequireAuth } from '../../shared/auth/RequireAuth'
import { BillingPage } from './pages/BillingPage'
import { FinesPage } from './pages/FinesPage'
import { PaymentsPage } from './pages/PaymentsPage'

export function FinanceRoutes() {
  return (
    <Routes>
      <Route element={<PaymentsPage />} path="payments" />
      <Route element={<FinesPage />} path="fines" />
      <Route
        element={
          <RequireAuth roles={['MANAGER']}>
            <BillingPage />
          </RequireAuth>
        }
        path="billing"
      />
      <Route element={<Navigate replace to="/finance/payments" />} path="*" />
    </Routes>
  )
}
