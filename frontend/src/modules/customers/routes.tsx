import { Navigate, Route, Routes } from "react-router-dom";

import { CustomerFormPage } from "./pages/CustomerFormPage";
import { CustomerHistoryPage } from "./pages/CustomerHistoryPage";
import { CustomerListPage } from "./pages/CustomerListPage";
import { InsuranceFormPage } from "./pages/InsuranceFormPage";
import { InsuranceListPage } from "./pages/InsuranceListPage";
import { OverdueReportPage } from "./pages/OverdueReportPage";
import { QuoteSimulatorPage } from "./pages/QuoteSimulatorPage";

export function CustomerRoutes() {
  return (
    <Routes>
      <Route element={<CustomerListPage />} path="" />
      <Route element={<CustomerFormPage />} path="new" />
      <Route element={<CustomerFormPage />} path=":customerId/edit" />
      <Route element={<CustomerHistoryPage />} path=":customerId/history" />
      <Route element={<InsuranceListPage />} path="insurances" />
      <Route element={<InsuranceFormPage />} path="insurances/new" />
      <Route element={<InsuranceFormPage />} path="insurances/:insuranceId/edit" />
      <Route element={<QuoteSimulatorPage />} path="quote" />
      <Route element={<OverdueReportPage />} path="overdue" />
      <Route element={<Navigate replace to="/customers" />} path="*" />
    </Routes>
  );
}
