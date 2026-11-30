import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { chooseSelector } from '../../../shared/test/astryx'
import { listBranches, listInspections } from '../../fleet/api/fleet'
import { ReturnPage } from '../pages/ReturnPage'
import { finalizeRental, returnRental } from '../api/rentals'

vi.mock('../../fleet/api/fleet', () => ({
  listBranches: vi.fn(),
  listInspections: vi.fn(),
}))

vi.mock('../api/rentals', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/rentals')>()
  return {
    ...actual,
    finalizeRental: vi.fn(),
    returnRental: vi.fn(),
  }
})

const entryInspection = {
  id: 902,
  rental_id: 77,
  inspection_type: 'ENTRY' as const,
  mileage: 1200,
  damages: '0.00',
  damage_description: '',
  has_damage: false,
  created_at: '2030-01-04T10:00:00Z',
}

describe('return page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listInspections).mockResolvedValue({
      count: 1,
      next: null,
      results: [entryInspection],
    })
    vi.mocked(listBranches).mockResolvedValue({
      count: 2,
      next: null,
      results: [
        { id: 3, name: 'Centro', address: '', city: 'SP', state: 'SP' },
        { id: 5, name: 'Aeroporto', address: '', city: 'GRU', state: 'SP' },
      ],
    })
  })

  it('displays the return fee breakdown and pending balance', async () => {
    const user = userEvent.setup()
    vi.mocked(returnRental).mockResolvedValue({
      id: 77,
      status: 'RETURNED',
      returned_at: '2030-01-04T10:00:00Z',
      late_day_count: 0,
      late_charge_amount: '0.00',
      inter_branch_charge_amount: '79.99',
      damage_charge_amount: '0.00',
      balance_due: '514.99',
    })
    vi.mocked(finalizeRental).mockRejectedValue(
      new Error('Saldo pendente de R$ 514,99.'),
    )
    render(<ReturnPage rentalId="77" />)

    await screen.findByLabelText('Vistoria de entrada')
    await chooseSelector(user, 'Vistoria de entrada', '902')
    await chooseSelector(user, 'Filial de devolução', 'Aeroporto · GRU')
    await user.click(screen.getByRole('button', { name: 'Registrar devolução' }))

    expect(await screen.findByText('R$ 79,99')).toBeInTheDocument()
    expect(screen.getByText('Saldo devido: R$ 514,99')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Finalizar locação' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Saldo pendente de R$ 514,99.',
    )
    expect(finalizeRental).toHaveBeenCalledWith('77')
  })

  it('shows completion after the remaining balance is settled', async () => {
    const user = userEvent.setup()
    vi.mocked(returnRental).mockResolvedValue({
      id: 77,
      status: 'RETURNED',
      returned_at: '2030-01-04T10:00:00Z',
      late_day_count: 0,
      late_charge_amount: '0.00',
      inter_branch_charge_amount: '0.00',
      damage_charge_amount: '0.00',
      balance_due: '0.00',
    })
    vi.mocked(finalizeRental).mockResolvedValue({
      id: 77,
      status: 'COMPLETED',
      finalized_at: '2030-01-04T11:00:00Z',
    })
    render(<ReturnPage rentalId="77" />)

    await screen.findByLabelText('Vistoria de entrada')
    await chooseSelector(user, 'Vistoria de entrada', '902')
    await chooseSelector(user, 'Filial de devolução', 'Centro · SP')
    await user.click(screen.getByRole('button', { name: 'Registrar devolução' }))
    await user.click(await screen.findByRole('button', { name: 'Finalizar locação' }))

    expect(await screen.findByText('Locação finalizada.')).toBeInTheDocument()
  })
})