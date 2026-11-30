import { Navigate, Route, Routes } from 'react-router-dom'

import {
  BranchFormPage,
  InspectionFormPage,
  MaintenanceFormPage,
  VehicleFormPage,
} from './FleetFormPages'
import {
  AvailabilityPage,
  BranchManagementPage,
  InspectionPage,
  MaintenancePage,
  VehicleManagementPage,
} from './FleetPages'

export function FleetRoutes() {
  return (
    <Routes>
      <Route element={<VehicleManagementPage />} path="vehicles" />
      <Route element={<VehicleFormPage />} path="vehicles/new" />
      <Route element={<VehicleFormPage />} path="vehicles/:id/edit" />
      <Route element={<BranchManagementPage />} path="branches" />
      <Route element={<BranchFormPage />} path="branches/new" />
      <Route element={<BranchFormPage />} path="branches/:id/edit" />
      <Route element={<AvailabilityPage />} path="availability" />
      <Route element={<InspectionPage />} path="inspections" />
      <Route element={<InspectionFormPage />} path="inspections/new" />
      <Route element={<MaintenancePage />} path="maintenance" />
      <Route element={<MaintenanceFormPage />} path="maintenance/new" />
      <Route element={<Navigate replace to="/fleet/vehicles" />} path="*" />
    </Routes>
  )
}
