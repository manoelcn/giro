import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../../shared/api/client'
import { AuthContext, type AuthContextValue } from '../../../shared/auth/AuthContext'
import { chooseSelector } from '../../../shared/test/astryx'
import { listBranches } from '../../fleet/api/fleet'
import { createEmployee, deactivateEmployee, listEmployees, type Employee } from '../api/employees'
import { EmployeesPage } from '../pages/EmployeesPage'
import { EmployeeFormPage } from '../pages/EmployeeFormPage'

vi.mock('../api/employees', () => ({
  listEmployees: vi.fn(),
  createEmployee: vi.fn(),
  deactivateEmployee: vi.fn(),
}))

vi.mock('../../fleet/api/fleet', () => ({
  listBranches: vi.fn(),
}))

const marina: Employee = {
  id: 1,
  user_id: 10,
  full_name: 'Marina Gerente',
  email: 'marina@example.test',
  role: 'MANAGER',
  role_label: 'Gerente',
  branch_id: 1,
  is_active: true,
}

const paulo: Employee = {
  ...marina,
  id: 2,
  user_id: 11,
  full_name: 'Paulo Atendente',
  email: 'paulo@example.test',
  role: 'ATTENDANT',
  role_label: 'Atendente',
}

const auth: AuthContextValue = {
  status: 'authenticated',
  employee: {
    employee_id: 1,
    user_id: 10,
    full_name: 'Marina Gerente',
    email: 'marina@example.test',
    role: 'MANAGER',
    role_label: 'Gerente',
    branch_id: 1,
  },
  login: vi.fn(),
  logout: vi.fn(),
  hasRole: (...roles) => roles.includes('MANAGER'),
}

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <EmployeesPage />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
}

describe('employees page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listEmployees).mockResolvedValue({ count: 2, next: null, results: [marina, paulo] })
    vi.mocked(listBranches).mockResolvedValue({
      count: 1,
      next: null,
      results: [{ id: 1, name: 'Centro', address: '', city: 'SP', state: 'SP' }],
    })
  })

  it('lists employees and does not offer to deactivate the current user', async () => {
    renderPage()

    expect(await screen.findByText('Paulo Atendente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Desativar Paulo Atendente' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Desativar Marina Gerente' }),
    ).not.toBeInTheDocument()
  })

  it('creates an employee with login', async () => {
    vi.mocked(listBranches).mockResolvedValue({
      count: 2,
      next: null,
      results: [
        { id: 1, name: 'Centro', address: '', city: 'SP', state: 'SP' },
        { id: 2, name: 'Aeroporto', address: '', city: 'GRU', state: 'SP' },
      ],
    })
    vi.mocked(createEmployee).mockResolvedValue({ ...paulo, id: 3, full_name: 'Rita' })
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AuthContext.Provider value={auth}>
          <EmployeeFormPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Nome completo'), 'Rita')
    await user.type(screen.getByLabelText('E-mail'), 'rita@example.test')
    await screen.findByLabelText('Filial')
    await chooseSelector(user, 'Filial', 'Aeroporto · GRU')
    await user.type(screen.getByLabelText('Usuário de login'), 'rita')
    await user.type(screen.getByLabelText('Senha inicial'), 'Giro@Atende2026')
    await user.click(screen.getByRole('button', { name: 'Cadastrar funcionário' }))

    expect(createEmployee).toHaveBeenCalledWith({
      full_name: 'Rita',
      email: 'rita@example.test',
      role: 'ATTENDANT',
      branch_id: 2,
      username: 'rita',
      password: 'Giro@Atende2026',
    })
  })

  it('shows the password validation message under the field', async () => {
    vi.mocked(createEmployee).mockRejectedValue(
      new ApiError({
        code: 'BUSINESS_RULE_VIOLATION',
        detail: 'A senha não atende aos requisitos.',
        fields: { password: ['Esta senha é muito curta.'] },
      }),
    )
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AuthContext.Provider value={auth}>
          <EmployeeFormPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Nome completo'), 'Rita')
    await user.type(screen.getByLabelText('E-mail'), 'rita@example.test')
    await screen.findByLabelText('Filial')
    await chooseSelector(user, 'Filial', 'Centro · SP')
    await user.type(screen.getByLabelText('Usuário de login'), 'rita')
    await user.type(screen.getByLabelText('Senha inicial'), '123')
    await user.click(screen.getByRole('button', { name: 'Cadastrar funcionário' }))

    expect(await screen.findByText('A senha não atende aos requisitos.')).toBeInTheDocument()
    expect(screen.getAllByText('Esta senha é muito curta.').length).toBeGreaterThan(0)
  })

  it('deactivates an employee', async () => {
    vi.mocked(deactivateEmployee).mockResolvedValue({ ...paulo, is_active: false })
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Desativar Paulo Atendente' }))

    expect(deactivateEmployee).toHaveBeenCalledWith(2)
    expect(await screen.findByText('Paulo Atendente desativado.')).toBeInTheDocument()
  })
})
