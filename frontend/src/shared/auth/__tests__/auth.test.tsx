import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApplicationShell } from '../../../App'
import { navigationItems, visibleNavigation, type NavigationItem } from '../../navigation'
import { AuthProvider } from '../AuthProvider'
import { LoginPage } from '../LoginPage'
import { RequireAuth } from '../RequireAuth'

const manager = {
  employee_id: 1,
  user_id: 10,
  full_name: 'Marina Gerente',
  email: 'marina@example.test',
  role: 'MANAGER',
  role_label: 'Gerente',
  branch_id: 1,
}

function jsonResponse(status: number, body: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function renderWithAuth(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route element={<LoginPage />} path="/login" />
          <Route
            element={
              <RequireAuth>
                <p>Área interna</p>
              </RequireAuth>
            }
            path="/reservations"
          />
          <Route
            element={
              <RequireAuth roles={['MANAGER']}>
                <p>Só gerente</p>
              </RequireAuth>
            }
            path="/billing"
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('authentication', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('redirects anonymous users to the login page', () => {
    renderWithAuth('/reservations')

    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.queryByText('Área interna')).not.toBeInTheDocument()
  })

  it('stores the access token and opens the protected page after login', async () => {
    fetchMock.mockImplementation((url: string) =>
      url === '/api/auth/login/'
        ? jsonResponse(200, { access: 'token-a', refresh: 'token-r' })
        : jsonResponse(200, manager),
    )
    const user = userEvent.setup()
    renderWithAuth('/reservations')

    await user.type(screen.getByLabelText('Usuário'), 'marina')
    await user.type(screen.getByLabelText('Senha'), 'segredo')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Área interna')).toBeInTheDocument()
    expect(localStorage.getItem('access_token')).toBe('token-a')
    expect(localStorage.getItem('refresh_token')).toBe('token-r')
    const meCall = fetchMock.mock.calls.find(([url]) => url === '/api/auth/me/')
    expect(new Headers(meCall?.[1].headers).get('Authorization')).toBe('Bearer token-a')
  })

  it('shows the API message when credentials are invalid', async () => {
    fetchMock.mockImplementation(() =>
      jsonResponse(401, { code: 'INVALID_CREDENTIALS', detail: 'Usuário ou senha inválidos.' }),
    )
    const user = userEvent.setup()
    renderWithAuth('/login')

    await user.type(screen.getByLabelText('Usuário'), 'marina')
    await user.type(screen.getByLabelText('Senha'), 'errada')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha inválidos.')
    expect(localStorage.getItem('access_token')).toBeNull()
  })

  it('discards the token when the user has no employee record', async () => {
    fetchMock.mockImplementation((url: string) =>
      url === '/api/auth/login/'
        ? jsonResponse(200, { access: 'token-a', refresh: 'token-r' })
        : jsonResponse(403, {
            code: 'ACCESS_DENIED',
            detail: 'Usuário sem cadastro de funcionário ativo.',
          }),
    )
    const user = userEvent.setup()
    renderWithAuth('/login')

    await user.type(screen.getByLabelText('Usuário'), 'admin')
    await user.type(screen.getByLabelText('Senha'), 'segredo')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('sem cadastro de funcionário')
    expect(localStorage.getItem('access_token')).toBeNull()
  })

  it('restores the session from a stored token', async () => {
    localStorage.setItem('access_token', 'token-a')
    fetchMock.mockImplementation(() => jsonResponse(200, manager))

    renderWithAuth('/reservations')

    expect(await screen.findByText('Área interna')).toBeInTheDocument()
  })

  it('blocks a page reserved to another role', async () => {
    localStorage.setItem('access_token', 'token-a')
    fetchMock.mockImplementation(() =>
      jsonResponse(200, { ...manager, role: 'ATTENDANT', role_label: 'Atendente' }),
    )

    renderWithAuth('/billing')

    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeInTheDocument()
    expect(screen.queryByText('Só gerente')).not.toBeInTheDocument()
  })

  it('logs out and clears the tokens', async () => {
    localStorage.setItem('access_token', 'token-a')
    localStorage.setItem('refresh_token', 'token-r')
    fetchMock.mockImplementation(() => jsonResponse(200, manager))
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <ApplicationShell />
        </AuthProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(localStorage.getItem('access_token')).toBeNull())
    expect(localStorage.getItem('refresh_token')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('returns to login when the token expires and refresh fails', async () => {
    localStorage.setItem('access_token', 'expired')
    localStorage.setItem('refresh_token', 'expired-r')
    fetchMock.mockImplementation(() =>
      jsonResponse(401, { code: 'AUTHENTICATION_REQUIRED', detail: 'Autenticação necessária.' }),
    )

    renderWithAuth('/reservations')

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(localStorage.getItem('access_token')).toBeNull()
  })
})

describe('navigation by role', () => {
  const items: NavigationItem[] = [
    ...navigationItems,
    { href: '/finance/billing', label: 'Faturamento', roles: ['MANAGER'], isSelected: () => false },
  ]

  it('hides manager-only items from attendants', () => {
    const labels = visibleNavigation(items, (...roles) => roles.includes('ATTENDANT')).map(
      (item) => item.label,
    )

    expect(labels).toContain('Reservas')
    expect(labels).not.toContain('Faturamento')
  })

  it('shows manager-only items to managers', () => {
    const labels = visibleNavigation(items, (...roles) => roles.includes('MANAGER')).map(
      (item) => item.label,
    )

    expect(labels).toContain('Faturamento')
  })
})
