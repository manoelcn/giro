import type { ReactElement } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../../shared/api/client'
import {
  getBillingReport,
  getStatement,
  listBranchOptions,
  listFines,
  listPayments,
  payFine,
  registerPayment,
  type Debt,
} from '../api/finance'
import { chooseSelector } from '../../../shared/test/astryx'
import { listRentals } from '../../rentals/api/rentals'
import { BillingPage } from '../pages/BillingPage'
import { FinesPage } from '../pages/FinesPage'
import { PaymentsPage } from '../pages/PaymentsPage'

vi.mock('../../rentals/api/rentals', () => ({
  listRentals: vi.fn(),
}))

vi.mock('../api/finance', async (importOriginal) => {
  const original = await importOriginal<typeof import('../api/finance')>()
  return {
    ...original,
    listPayments: vi.fn(),
    registerPayment: vi.fn(),
    getStatement: vi.fn(),
    listFines: vi.fn(),
    payFine: vi.fn(),
    getBillingReport: vi.fn(),
    listBranchOptions: vi.fn(),
  }
})

const lateFine: Debt = {
  id: 5,
  kind: 'FINE',
  type: 'LATE',
  description: 'Multa por atraso na devolução',
  rental_id: 12,
  customer_id: 41,
  branch_id: 1,
  amount: '132.00',
  amount_paid: '0.00',
  outstanding: '132.00',
  status: 'PENDING',
  created_at: '2026-11-29T12:00:00Z',
  paid_at: null,
}

function renderPage(page: ReactElement) {
  return render(<MemoryRouter>{page}</MemoryRouter>)
}

const payment = {
  id: 1,
  rental_id: 12,
  customer_id: 41,
  branch_id: 1,
  amount: '100.00',
  method: 'PIX',
  method_label: 'Pix',
  is_deposit: false,
  created_at: '2026-11-29T12:00:00Z',
}

describe('payments page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listRentals).mockResolvedValue({
      count: 1,
      next: null,
      results: [{
        id: 12,
        customer_id: 41,
        status: 'PICKED_UP',
        pickup_branch_id: 1,
        return_branch_id: 1,
        actual_return_branch_id: null,
        starts_at: '2026-11-29T12:00:00Z',
        expected_return_at: '2026-12-01T12:00:00Z',
      }],
      overdue_alerts: [],
    })
    vi.mocked(getStatement).mockResolvedValue({
      rental_id: 12,
      balance_due: '132.00',
      deposit_held: '300.00',
      deposit_available: '300.00',
      debts: [lateFine],
    })
    vi.mocked(listPayments).mockResolvedValue({ count: 0, next: null, results: [] })
  })

  it('shows the rental statement and registers a payment', async () => {
    vi.mocked(registerPayment).mockResolvedValue(payment)
    const user = userEvent.setup()
    renderPage(<PaymentsPage />)

    await screen.findByLabelText('Locação')
    await chooseSelector(user, 'Locação', '12')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(await screen.findByText('Multa por atraso na devolução')).toBeInTheDocument()
    expect(screen.getByText(/Saldo devedor/)).toHaveTextContent('R$ 132,00')

    await user.type(screen.getByLabelText('Valor (R$)'), '100')
    await chooseSelector(user, 'Forma de pagamento', 'Dinheiro')
    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    expect(registerPayment).toHaveBeenCalledWith({
      rental_id: 12,
      amount: '100',
      method: 'CASH',
      is_deposit: false,
    })
    expect(await screen.findByText('Pagamento registrado.')).toBeInTheDocument()
    expect(getStatement).toHaveBeenCalledTimes(2)
  })

  it('registers a deposit when the checkbox is marked', async () => {
    vi.mocked(registerPayment).mockResolvedValue({ ...payment, is_deposit: true })
    const user = userEvent.setup()
    renderPage(<PaymentsPage />)
    await screen.findByLabelText('Locação')
    await chooseSelector(user, 'Locação', '12')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    await screen.findByText('Multa por atraso na devolução')

    await user.type(screen.getByLabelText('Valor (R$)'), '300')
    await user.click(screen.getByLabelText('É caução'))
    await user.click(screen.getByRole('button', { name: 'Registrar caução' }))

    expect(registerPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: '300', is_deposit: true }),
    )
  })

  it('shows the business error returned by the API', async () => {
    vi.mocked(registerPayment).mockRejectedValue(
      new ApiError({ code: 'OVERPAYMENT', detail: 'O saldo devedor é R$ 132.00.' }),
    )
    const user = userEvent.setup()
    renderPage(<PaymentsPage />)
    await screen.findByLabelText('Locação')
    await chooseSelector(user, 'Locação', '12')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))
    await screen.findByText('Multa por atraso na devolução')

    await user.type(screen.getByLabelText('Valor (R$)'), '999')
    await user.click(screen.getByRole('button', { name: 'Registrar pagamento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('O saldo devedor é R$ 132.00.')
  })
})

describe('fines page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listFines).mockResolvedValue({ count: 1, next: null, results: [lateFine] })
  })

  it('lists pending fines by default and pays one', async () => {
    vi.mocked(payFine).mockResolvedValue({ ...payment, amount: '132.00' })
    const user = userEvent.setup()
    renderPage(<FinesPage />)

    expect(await screen.findByText('Multa por atraso na devolução')).toBeInTheDocument()
    expect(listFines).toHaveBeenCalledWith()

    await chooseSelector(user, 'Forma de pagamento', 'Cartão')
    await user.click(screen.getByRole('button', { name: 'Pagar multa 5' }))

    expect(payFine).toHaveBeenCalledWith(5, 'CARD')
    expect(await screen.findByText('Multa da locação 12 paga.')).toBeInTheDocument()
    await waitFor(() => expect(listFines).toHaveBeenCalledTimes(2))
  })

  it('loads all fines and applies the default pending table filter', async () => {
    renderPage(<FinesPage />)
    await screen.findByText('Multa por atraso na devolução')

    await waitFor(() => expect(listFines).toHaveBeenCalledWith())
    expect(listFines).toHaveBeenCalledTimes(1)
  })
})

describe('billing page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listBranchOptions).mockResolvedValue({
      count: 1,
      next: null,
      results: [{ id: 1, name: 'Centro' }],
    })
  })

  it('generates the report for the selected branch and period', async () => {
    vi.mocked(getBillingReport).mockResolvedValue({
      branch_id: 1,
      start: '2026-11-01',
      end: '2026-11-30',
      revenue_total: '372.00',
      revenue_by_method: { CASH: '132.00', CARD: '0.00', PIX: '240.00', DEPOSIT: '0.00' },
      payment_count: 2,
      deposits_held_total: '300.00',
      currency: 'BRL',
    })
    const user = userEvent.setup()
    renderPage(<BillingPage />)

    await chooseSelector(user, 'Filial', 'Centro')
    await user.clear(screen.getByLabelText('De'))
    await user.type(screen.getByLabelText('De'), '2026-11-01')
    await user.clear(screen.getByLabelText('Até'))
    await user.type(screen.getByLabelText('Até'), '2026-11-30')
    await user.click(screen.getByRole('button', { name: 'Gerar relatório' }))

    expect(getBillingReport).toHaveBeenCalledWith({
      start: '2026-11-01',
      end: '2026-11-30',
      branchId: 1,
    })
    expect(await screen.findByText(/Receita total/)).toHaveTextContent('R$ 372,00')
    expect(screen.getByText(/Caução recebida/)).toHaveTextContent('R$ 300,00')
  })
})
