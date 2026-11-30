import { BrowserRouter, Route, Routes } from "react-router-dom";

import { ShellSideNav } from "./app/shell-side-nav/page";
import { AccountRoutes } from "./modules/accounts/routes";
import { CustomerHistoryPage } from "./modules/customers/pages/CustomerHistoryPage";
import { CustomerRoutes } from "./modules/customers/routes";
import { FinanceRoutes } from "./modules/finance/routes";
import { FleetRoutes } from "./modules/fleet/routes";
import { RentalRoutes } from "./modules/rentals/routes";
import { useAuth } from "./shared/auth/AuthContext";
import { AuthProvider } from "./shared/auth/AuthProvider";
import { CustomerRegistrationPage } from "./shared/auth/CustomerRegistrationPage";
import { LoginPage } from "./shared/auth/LoginPage";
import { RequireAuth } from "./shared/auth/RequireAuth";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ApplicationShell />
      </AuthProvider>
    </BrowserRouter>
  );
}

export function ApplicationShell() {
  const { employee } = useAuth();

  return (
    <ShellSideNav>
      <Routes>
        <Route element={<LoginPage />} path="/login" />
        <Route element={<CustomerRegistrationPage />} path="/register" />
        <Route
          element={
            <RequireAuth roles={["CUSTOMER"]}>
              <CustomerHistoryPage
                customerId={
                  employee?.role === "CUSTOMER" ? employee.customer_id : undefined
                }
              />
            </RequireAuth>
          }
          path="/my/history"
        />
        <Route
          element={
            <RequireAuth roles={["MANAGER", "ATTENDANT"]}>
              <CustomerRoutes />
            </RequireAuth>
          }
          path="/customers/*"
        />
        <Route
          element={
            <RequireAuth roles={["MANAGER", "ATTENDANT"]}>
              <FleetRoutes />
            </RequireAuth>
          }
          path="/fleet/*"
        />
        <Route
          element={
            <RequireAuth roles={["MANAGER", "ATTENDANT"]}>
              <FinanceRoutes />
            </RequireAuth>
          }
          path="/finance/*"
        />
        <Route
          element={
            <RequireAuth roles={["MANAGER"]}>
              <AccountRoutes />
            </RequireAuth>
          }
          path="/accounts/*"
        />
        <Route
          element={
            <RequireAuth roles={["MANAGER", "ATTENDANT"]}>
              <RentalRoutes />
            </RequireAuth>
          }
          path="*"
        />
      </Routes>
    </ShellSideNav>
  );
}

export default App;
