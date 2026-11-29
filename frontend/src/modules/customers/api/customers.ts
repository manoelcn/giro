import { apiRequest } from "../../../shared/api/client";

// ---------------------------------------------------------------- Clientes

export type CustomerStatus = "ACTIVE" | "BLOCKED";
export type LicenseCategory = "A" | "B" | "AB" | "C" | "D" | "E";

export type Customer = {
  id: number;
  full_name: string;
  national_id: string;
  email: string;
  phone: string;
  birth_date: string;
  status: CustomerStatus;
  completed_rentals: number;
};

export type License = {
  id?: number;
  number: string;
  category: LicenseCategory;
  expires_on: string;
};

export type CustomerDetail = Customer & { licenses: License[] };

export type CustomerInput = {
  full_name: string;
  national_id: string;
  email: string;
  phone: string;
  birth_date: string;
  licenses: License[];
};

export interface CustomerList {
  count: number;
  next: string | null;
  results: Customer[];
}

export async function listCustomers(search = ""): Promise<CustomerList> {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  return apiRequest(`/customers/customers${query}`);
}

export async function getCustomer(id: number): Promise<CustomerDetail> {
  return apiRequest(`/customers/customers/${id}`);
}

export async function createCustomer(input: CustomerInput): Promise<CustomerDetail> {
  return apiRequest("/customers/customers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateCustomer(
  id: number,
  input: CustomerInput,
): Promise<CustomerDetail> {
  return apiRequest(`/customers/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteCustomer(id: number): Promise<void> {
  return apiRequest(`/customers/customers/${id}`, { method: "DELETE" });
}

export async function blockCustomer(id: number): Promise<CustomerDetail> {
  return apiRequest(`/customers/customers/${id}/block`, { method: "POST" });
}

export async function unblockCustomer(id: number): Promise<CustomerDetail> {
  return apiRequest(`/customers/customers/${id}/unblock`, { method: "POST" });
}

// ------------------------------------------------------------ Locações

export type RentalRow = {
  rental_id: number;
  status: string;
  vehicle_id: number;
  vehicle_label: string;
  starts_at: string;
  expected_return_at: string;
  picked_up_at: string | null;
  returned_at: string | null;
  late_day_count: number;
  late_charge_amount: string;
  damage_charge_amount: string;
  inter_branch_charge_amount: string;
  quoted_total: string;
};

export type CustomerHistory = {
  customer: { id: number; full_name: string; completed_rentals: number };
  count: number;
  next: string | null;
  results: RentalRow[];
};

export type OverdueRow = RentalRow & {
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  overdue_days: number;
};

export type OverdueReport = {
  count: number;
  next: string | null;
  results: OverdueRow[];
};

export async function getCustomerHistory(id: number): Promise<CustomerHistory> {
  return apiRequest(`/customers/customers/${id}/rentals`);
}

export async function getOverdueReport(): Promise<OverdueReport> {
  return apiRequest("/customers/reports/overdue");
}

// ----------------------------------------------------------------- Seguros

export type InsuranceType = "BASIC" | "FULL";

export type Insurance = {
  id: number;
  name: string;
  insurance_type: InsuranceType;
  daily_cost: string;
  deductible: string;
  coverage_limit: string;
  customer_share_percent: string | null;
  third_party_coverage: boolean | null;
  roadside_assistance: boolean | null;
};

export type InsuranceInput = {
  name: string;
  insurance_type: InsuranceType;
  daily_cost: string;
  deductible: string;
  coverage_limit: string;
  customer_share_percent?: string;
  third_party_coverage?: boolean;
  roadside_assistance?: boolean;
};

export interface InsuranceList {
  count: number;
  next: string | null;
  results: Insurance[];
}

export async function listInsurances(): Promise<InsuranceList> {
  return apiRequest("/customers/insurances");
}

export async function getInsurance(id: number): Promise<Insurance> {
  return apiRequest(`/customers/insurances/${id}`);
}

export async function createInsurance(input: InsuranceInput): Promise<Insurance> {
  return apiRequest("/customers/insurances", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateInsurance(
  id: number,
  input: InsuranceInput,
): Promise<Insurance> {
  return apiRequest(`/customers/insurances/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteInsurance(id: number): Promise<void> {
  return apiRequest(`/customers/insurances/${id}`, { method: "DELETE" });
}

// --------------------------------------------------------------- Orçamento

export type QuoteInput = {
  customer_id: number;
  daily_rate: string;
  days: number;
  insurance_id: number | null;
};

export type Quote = {
  days: number;
  daily_rate: string;
  insurance_daily_cost: string;
  subtotal: string;
  duration_discount_percent: string;
  loyalty_discount_percent: string;
  discount_percent: string;
  discount_amount: string;
  total: string;
};

export async function simulateQuote(input: QuoteInput): Promise<Quote> {
  return apiRequest("/customers/quote", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
