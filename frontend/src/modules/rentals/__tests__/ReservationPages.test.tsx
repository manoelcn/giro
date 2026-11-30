import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { chooseSelector } from '../../../shared/test/astryx'
import { listCustomers, listInsurances } from '../../customers/api/customers'
import { listBranches, listVehicles } from '../../fleet/api/fleet'
import { NewReservationPage } from '../pages/NewReservationPage'
import { ReservationListPage } from '../pages/ReservationListPage'
import {
  createReservation,
  getReservation,
  listReservations,
  quoteReservation,
} from '../api/reservations'

vi.mock('../api/reservations', () => ({
  createReservation: vi.fn(),
  getReservation: vi.fn(),
  listReservations: vi.fn(),
  quoteReservation: vi.fn(),
}))

vi.mock('../../customers/api/customers', () => ({
  listCustomers: vi.fn(),
  listInsurances: vi.fn(),
}))

vi.mock('../../fleet/api/fleet', () => ({
  listBranches: vi.fn(),
  listVehicles: vi.fn(),
}))

const quote = {
  daily_rate: '120.00',
  first_day_amount: '145.00',
  quoted_total: '435.00',
  currency: 'BRL',
}

const emptyList = { count: 0, next: null, results: [] }

describe('reservation pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listCustomers).mockResolvedValue({
      count: 1,
      next: null,
      results: [{ id: 41, full_name: 'Maria', national_id: '', email: '', phone: '', birth_date: '', status: 'ACTIVE', completed_rentals: 0 }],
    })
    vi.mocked(listVehicles).mockResolvedValue({
      count: 1,
      next: null,
      results: [{
        id: 12,
        plate: 'ABC1D23',
        model: 'Sedan',
        year: 2025,
        mileage: 0,
        status: 'AVAILABLE',
        daily_rate: '120',
        deposit_amount: '300',
        required_license_category: 'B',
        minimum_driver_age: 21,
        branch: 3,
        branch_name: 'Centro',
        vehicle_type: 'CAR',
        last_maintenance_mileage: 0,
        maintenance_interval_km: 10000,
        doors: 4,
        trunk_capacity_liters: 300,
        displacement_cc: null,
        helmet_included: null,
        load_capacity_kg: null,
      }],
    })
    vi.mocked(listBranches).mockResolvedValue({
      count: 2,
      next: null,
      results: [
        { id: 3, name: 'Centro', address: '', city: 'SP', state: 'SP' },
        { id: 5, name: 'Aeroporto', address: '', city: 'GRU', state: 'SP' },
      ],
    })
    vi.mocked(listInsurances).mockResolvedValue(emptyList)
  })

  it('displays the quote and confirms a reservation', async () => {
    const user = userEvent.setup()
    vi.mocked(quoteReservation).mockResolvedValue(quote)
    vi.mocked(createReservation).mockResolvedValue({
      id: 102,
      rental_id: 77,
      status: 'CONFIRMED',
      starts_at: '2030-01-01T10:00:00Z',
      expected_return_at: '2030-01-04T10:00:00Z',
      quoted_total: '435.00',
    })

    render(<NewReservationPage />)

    await screen.findByLabelText('Cliente')
    await chooseSelector(user, 'Cliente', 'Maria')
    await chooseSelector(user, 'Veículo', 'ABC1D23 · Sedan')
    await chooseSelector(user, 'Filial de retirada', 'Centro · SP')
    await chooseSelector(user, 'Filial de devolução', 'Aeroporto · GRU')
    await user.click(screen.getByRole('button', { name: 'Consultar cotação' }))

    expect(await screen.findByText('R$ 435,00')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))

    await waitFor(() => expect(createReservation).toHaveBeenCalledWith(
      expect.objectContaining({ accepted_total: '435.00' }),
    ))
    expect(await screen.findByText(/Reserva #102 confirmada/)).toBeInTheDocument()
  })

  it('looks up and displays a reservation from the reservation list', async () => {
    const user = userEvent.setup()
    vi.mocked(listReservations).mockResolvedValue({
      count: 1,
      next: null,
      results: [{
        id: 102,
        rental_id: 77,
        status: 'CONFIRMED',
        starts_at: '2030-01-01T10:00:00Z',
        expected_return_at: '2030-01-04T10:00:00Z',
        quoted_total: '435.00',
      }],
    })
    vi.mocked(getReservation).mockResolvedValue({
      id: 102,
      rental_id: 77,
      status: 'CONFIRMED',
      starts_at: '2030-01-01T10:00:00Z',
      expected_return_at: '2030-01-04T10:00:00Z',
      quoted_total: '435.00',
    })

    render(<ReservationListPage />)
    await screen.findByLabelText('Reserva')
    await chooseSelector(user, 'Reserva', '102')
    await user.click(screen.getByRole('button', { name: 'Buscar reserva' }))

    expect(await screen.findByText('Reserva #102')).toBeInTheDocument()
    expect(getReservation).toHaveBeenCalledWith('102')
  })
})