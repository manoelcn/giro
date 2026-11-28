import { apiRequest } from "../../../shared/api/client";

export type CustomerStatus = "ACTIVE" | "BLOCKED";

export type Customer = {
  id: number;
  full_name: string;
  national_id: string;
  email: string;
  phone: string;
  birth_date: string;
  status: CustomerStatus;
};

export interface CustomerList {
  count: number;
  next: string | null;
  results: Customer[];
}

export async function listCustomers(): Promise<CustomerList> {
  return apiRequest("/customers/customers");
}

export type InsuranceType = "BASIC" | "FULL" | "INSURANCE";

export type Insurance = {
  id: number;
  name: string;
  daily_cost: string;
  deductible: string;
  coverage_limit: string;
  insurance_type: InsuranceType;
};

export interface InsuranceList {
  count: number;
  next: string | null;
  results: Insurance[];
}

export async function listInsurances(): Promise<InsuranceList> {
  return apiRequest("/customers/insurances");
}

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