import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  AvailabilityPage,
  MaintenancePage,
} from '../FleetPages'
import { InspectionFormPage, VehicleFormPage } from '../FleetFormPages'
import { chooseSelector } from '../../../shared/test/astryx'
import { listRentals } from '../../rentals/api/rentals'
import {
  findAvailableVehicles,
  listBranches,
  listInspections,
  listMaintenance,
  listVehicles,
  registerInspection,
  releaseMaintenance,
  saveVehicle,
} from '../api/fleet'

vi.mock('../../rentals/api/rentals', () => ({
  listRentals: vi.fn(),
}))

vi.mock('../api/fleet', () => ({
  deleteBranch: vi.fn(),
  deleteVehicle: vi.fn(),
  findAvailableVehicles: vi.fn(),
  listBranches: vi.fn(),
  listInspections: vi.fn(),
  listMaintenance: vi.fn(),
  listVehicles: vi.fn(),
  registerInspection: vi.fn(),
  releaseMaintenance: vi.fn(),
  saveBranch: vi.fn(),
  saveVehicle: vi.fn(),
  startMaintenance: vi.fn(),
}))

const branch = {
  id: 1,
  name: 'Centro',
  address: 'Rua Central, 1',
  city: 'São Paulo',
  state: 'SP',
}

const vehicle = {
  id: 5,
  plate: 'ABC1D23',
  model: 'Sedan',
  year: 2025,
  mileage: 1200,
  status: 'AVAILABLE' as const,
  daily_rate: '120.00',
  deposit_amount: '300.00',
  required_license_category: 'B',
  minimum_driver_age: 21,
  branch: 1,
  branch_name: 'Centro',
  vehicle_type: 'CAR' as const,
  last_maintenance_mileage: 0,
  maintenance_interval_km: 10000,
  doors: 4,
  trunk_capacity_liters: 300,
  displacement_cc: null,
  helmet_included: null,
  load_capacity_kg: null,
}

const emptyList = { count: 0, next: null, results: [] }

function renderInApp(ui: React.ReactNode, initialEntry = '/') {
  return render(<MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>)
}

describe('fleet pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listVehicles).mockResolvedValue(emptyList)
    vi.mocked(listBranches).mockResolvedValue({ count: 1, next: null, results: [branch] })
    vi.mocked(listInspections).mockResolvedValue(emptyList)
    vi.mocked(listMaintenance).mockResolvedValue(emptyList)
    vi.mocked(listRentals).mockResolvedValue({
      count: 1,
      next: null,
      results: [{
        id: 8,
        customer_id: 1,
        status: 'RESERVED',
        pickup_branch_id: 1,
        return_branch_id: 1,
        actual_return_branch_id: null,
        starts_at: '2026-11-26T12:00:00Z',
        expected_return_at: '2026-11-28T12:00:00Z',
      }],
      overdue_alerts: [],
    })
  })

  it('creates a vehicle from the fleet form', async () => {
    const user = userEvent.setup()
    vi.mocked(saveVehicle).mockResolvedValue(vehicle)
    vi.mocked(listBranches).mockResolvedValue({ count: 1, next: null, results: [branch] })
    renderInApp(<VehicleFormPage />, '/fleet/vehicles/new')

    expect(await screen.findByLabelText('Placa')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Placa'), 'ABC1D23')
    await user.type(screen.getByLabelText('Modelo'), 'Sedan')
    await chooseSelector(user, 'Filial', 'Centro · São Paulo')
    await user.click(screen.getByRole('button', { name: 'Cadastrar veículo' }))

    await waitFor(() => expect(saveVehicle).toHaveBeenCalledWith(
      expect.objectContaining({ plate: 'ABC1D23', vehicle_type: 'CAR', branch: 1 }),
      undefined,
    ))
  })

  it('shows vehicles available for the selected period', async () => {
    const user = userEvent.setup()
    vi.mocked(findAvailableVehicles).mockResolvedValue({
      count: 1,
      next: null,
      results: [vehicle],
    })
    renderInApp(<AvailabilityPage />)
    await user.type(screen.getByLabelText('Retirada'), '2027-01-10T09:00')
    await user.type(screen.getByLabelText('Devolução prevista'), '2027-01-12T09:00')
    await user.click(screen.getByRole('button', { name: 'Consultar veículos' }))

    expect(await screen.findByText('ABC1D23')).toBeInTheDocument()
    expect(findAvailableVehicles).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
    )
  })

  it('prefills the inspection form from the rental query and registers it', async () => {
    vi.mocked(registerInspection).mockResolvedValue({
      id: 10,
      rental_id: 8,
      inspection_type: 'EXIT',
      mileage: 1250,
      damages: '0.00',
      damage_description: '',
      has_damage: false,
      created_at: '2026-11-26T12:00:00Z',
    })
    renderInApp(<InspectionFormPage />, '/fleet/inspections/new?rentalId=8&type=EXIT')
    await screen.findByLabelText('Locação')
    expect(screen.getByLabelText('Locação')).toHaveTextContent(/Locação #8/)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Quilometragem (km)'), '1250')
    await user.click(screen.getByRole('button', { name: 'Registrar vistoria' }))

    await waitFor(() => expect(registerInspection).toHaveBeenCalledWith({
      rental_id: 8,
      inspection_type: 'EXIT',
      mileage: 1250,
      damages: '0.00',
      damage_description: '',
    }))
  })

  it('releases a maintenance record', async () => {
    vi.mocked(listMaintenance).mockResolvedValue({
      count: 1,
      next: null,
      results: [{
        id: 9,
        vehicle: 5,
        vehicle_plate: 'ABC1D23',
        vehicle_model: 'Sedan',
        reason: 'Revisão programada',
        mileage: 1200,
        started_at: '2026-11-26T12:00:00Z',
        completed_at: null,
      }],
    })
    vi.mocked(releaseMaintenance).mockResolvedValue({
      id: 9,
      vehicle: 5,
      vehicle_plate: 'ABC1D23',
      vehicle_model: 'Sedan',
      reason: 'Revisão programada',
      mileage: 1200,
      started_at: '2026-11-26T12:00:00Z',
      completed_at: '2026-11-26T13:00:00Z',
    })
    renderInApp(<MaintenancePage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Liberar veículo' }))

    await waitFor(() => expect(releaseMaintenance).toHaveBeenCalledWith(9))
    expect(await screen.findByText('Veículo ABC1D23 liberado.')).toBeInTheDocument()
  })
})