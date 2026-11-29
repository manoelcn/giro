import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import type {
  Customer,
  CustomerDetail,
  Insurance,
  OverdueRow,
  RentalRow,
} from "../api/customers";

export const ana: Customer = {
  id: 1,
  full_name: "Ana Silva",
  national_id: "11111111111",
  email: "ana@example.test",
  phone: "11990000000",
  birth_date: "1990-05-10",
  status: "ACTIVE",
  completed_rentals: 2,
};

export const anaDetail: CustomerDetail = {
  ...ana,
  licenses: [{ id: 10, number: "CNH-1", category: "B", expires_on: "2035-01-01" }],
};

export const basic: Insurance = {
  id: 2,
  name: "Básico",
  insurance_type: "BASIC",
  daily_cost: "25.00",
  deductible: "3000.00",
  coverage_limit: "5000.00",
  customer_share_percent: "80.00",
  third_party_coverage: null,
  roadside_assistance: null,
};

export const full: Insurance = {
  id: 3,
  name: "Completo",
  insurance_type: "FULL",
  daily_cost: "45.00",
  deductible: "1000.00",
  coverage_limit: "50000.00",
  customer_share_percent: null,
  third_party_coverage: true,
  roadside_assistance: true,
};

export const rental: RentalRow = {
  rental_id: 5,
  status: "RETURNED",
  vehicle_id: 9,
  vehicle_label: "ABC1D23 - Onix",
  starts_at: "2030-01-01T10:00:00Z",
  expected_return_at: "2030-01-04T10:00:00Z",
  picked_up_at: "2030-01-01T10:05:00Z",
  returned_at: "2030-01-04T09:00:00Z",
  late_day_count: 0,
  late_charge_amount: "0.00",
  damage_charge_amount: "0.00",
  inter_branch_charge_amount: "0.00",
  quoted_total: "435.00",
};

export const overdue: OverdueRow = {
  ...rental,
  rental_id: 6,
  status: "OVERDUE",
  late_day_count: 2,
  late_charge_amount: "180.00",
  customer_id: 1,
  customer_name: "Ana Silva",
  customer_phone: "11990000000",
  customer_email: "ana@example.test",
  overdue_days: 2,
};

export function renderAt(path: string, routePath: string, element: ReactElement) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={element} path={routePath} />
        <Route element={<p>Destino da navegação</p>} path="*" />
      </Routes>
    </MemoryRouter>,
  );
}
