import { Navigate, Route, Routes } from "react-router-dom";

import { CustomerListPage } from "./pages/CustomerListPage";
import { QuoteSimulatorPage } from "./pages/QuoteSimulatorPage";

export function CustomerRoutes() {
  return (
    <Routes>
      <Route element={<CustomerListPage />} path="" />
      <Route element={<QuoteSimulatorPage />} path="quote" />
      <Route element={<Navigate replace to="/customers" />} path="*" />
    </Routes>
  );
}
