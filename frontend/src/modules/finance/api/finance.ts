import { apiRequest } from '../../../shared/api/client'

export type PaymentMethod = 'CASH' | 'CARD' | 'PIX'
export type DebtStatus = 'PENDING' | 'PAID'

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'PIX', label: 'Pix' },
  { value: 'CARD', label: 'Cartão' },
  { value: 'CASH', label: 'Dinheiro' },
]

export type ListEnvelope<T> = {
  count: number
  next: string | null
  results: T[]
}

export type Payment = {
  id: number
  rental_id: number
  customer_id: number | null
  branch_id: number | null
  amount: string
  method: string
  method_label: string
  is_deposit: boolean
  created_at: string
}

export type Debt = {
  id: number
  kind: 'CHARGE' | 'FINE'
  type: string
  description: string
  rental_id: number
  customer_id: number
  branch_id: number | null
  amount: string
  amount_paid: string
  outstanding: string
  status: DebtStatus
  created_at: string
  paid_at: string | null
}

export type RentalStatement = {
  rental_id: number
  balance_due: string
  deposit_held: string
  deposit_available: string
  debts: Debt[]
}

export type PaymentInput = {
  rental_id: number
  amount: string
  method: PaymentMethod
  is_deposit: boolean
}

export type BillingReport = {
  branch_id: number | null
  start: string
  end: string
  revenue_total: string
  revenue_by_method: Record<string, string>
  payment_count: number
  deposits_held_total: string
  currency: 'BRL'
}

export type BranchOption = {
  id: number
  name: string
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value))
    }
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export function listPayments(rentalId?: number): Promise<ListEnvelope<Payment>> {
  return apiRequest(`/finance/payments${query({ rental_id: rentalId })}`)
}

export function registerPayment(input: PaymentInput): Promise<Payment> {
  return apiRequest('/finance/payments', { method: 'POST', body: JSON.stringify(input) })
}

export function getStatement(rentalId: number): Promise<RentalStatement> {
  return apiRequest(`/finance/rentals/${rentalId}/statement`)
}

export function listFines(status?: DebtStatus): Promise<ListEnvelope<Debt>> {
  return apiRequest(`/finance/fines${query({ status })}`)
}

export function payFine(fineId: number, method: PaymentMethod): Promise<Payment> {
  return apiRequest(`/finance/fines/${fineId}/pay`, {
    method: 'POST',
    body: JSON.stringify({ method }),
  })
}

export function getBillingReport(params: {
  start: string
  end: string
  branchId?: number
}): Promise<BillingReport> {
  return apiRequest(
    `/finance/reports/billing${query({
      start: params.start,
      end: params.end,
      branch_id: params.branchId,
    })}`,
  )
}

export function listBranchOptions(): Promise<ListEnvelope<BranchOption>> {
  return apiRequest('/fleet/branches')
}
