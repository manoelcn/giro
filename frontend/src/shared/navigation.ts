import type { Role } from './auth/api'

export interface NavigationItem {
  href: string
  label: string
  /** Perfis autorizados a ver o item. */
  roles?: Role[]
  isSelected: (pathname: string) => boolean
}

export const navigationItems: NavigationItem[] = [
  {
    href: '/reservations',
    label: 'Reservas',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/reservations',
  },
  {
    href: '/reservations/new',
    label: 'Nova reserva',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/reservations/new',
  },
  {
    href: '/rentals',
    label: 'Locações',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p.startsWith('/rentals'),
  },
  {
    href: '/customers',
    label: 'Clientes',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/customers',
  },
  {
    href: '/my/history',
    label: 'Meu histórico',
    roles: ['CUSTOMER'],
    isSelected: (p) => p === '/my/history',
  },
  {
    href: '/customers/quote',
    label: 'Orçamento',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/customers/quote',
  },
  {
    href: '/fleet/vehicles',
    label: 'Frota',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p.startsWith('/fleet'),
  },
  {
    href: '/finance/payments',
    label: 'Pagamentos',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/finance/payments',
  },
  {
    href: '/finance/fines',
    label: 'Multas',
    roles: ['MANAGER', 'ATTENDANT'],
    isSelected: (p) => p === '/finance/fines',
  },
  {
    href: '/finance/billing',
    label: 'Faturamento',
    roles: ['MANAGER'],
    isSelected: (p) => p === '/finance/billing',
  },
  {
    href: '/accounts/employees',
    label: 'Funcionários',
    roles: ['MANAGER'],
    isSelected: (p) => p.startsWith('/accounts'),
  },
]

export function visibleNavigation(
  items: NavigationItem[],
  hasRole: (...roles: Role[]) => boolean,
): NavigationItem[] {
  return items.filter((item) => !item.roles || hasRole(...item.roles))
}
