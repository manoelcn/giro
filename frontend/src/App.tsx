import type { ComponentPropsWithoutRef } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";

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
import { navigationItems, visibleNavigation } from "./shared/navigation";

type InternalLinkProps = ComponentPropsWithoutRef<"a"> & { href?: string };

function InternalLink({ href = "/reservations", ...props }: InternalLinkProps) {
  return <Link to={href} {...props} />;
}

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
  const { pathname } = useLocation();
  const { status, employee, hasRole, logout } = useAuth();
  const isAuthenticated = status === "authenticated";
  const isCustomer = employee?.role === "CUSTOMER";

  return (
    <AppShell
      contentPadding={4}
      height="auto"
      topNav={
        <TopNav
          endContent={
            isAuthenticated && employee ? (
              <HStack gap={3}>
                <Text as="span" color="secondary">
                  {employee.full_name} ({employee.role_label})
                </Text>
                <Button label="Sair" onClick={logout} size="sm" />
              </HStack>
            ) : undefined
          }
          heading={
            <TopNavHeading
              as={InternalLink}
              heading="Giro"
              headingHref={isCustomer ? "/my/history" : "/reservations"}
            />
          }
          label="Navegação principal"
        >
          {isAuthenticated &&
            visibleNavigation(navigationItems, hasRole).map((item) => (
              <TopNavItem
                as={InternalLink}
                href={item.href}
                isSelected={item.isSelected(pathname)}
                key={item.href}
                label={item.label}
              />
            ))}
        </TopNav>
      }
      variant="surface"
    >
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
    </AppShell>
  );
}

export default App;
