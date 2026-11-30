import type { Role } from './auth/api'

export interface NavigationItem {
  href: string
  label: string
  /** Perfis que veem o item. Sem `roles`, todos os funcionários autenticados veem. */
  roles?: Role[]
  isSelected: (pathname: string) => boolean
}

export const navigationItems: NavigationItem[] = [
  { href: '/reservations', label: 'Reservas', isSelected: (p) => p === '/reservations' },
  {
    href: '/reservations/new',
    label: 'Nova reserva',
    isSelected: (p) => p === '/reservations/new',
  },
  { href: '/rentals', label: 'Locações', isSelected: (p) => p.startsWith('/rentals') },
  { href: '/customers', label: 'Clientes', isSelected: (p) => p === '/customers' },
  {
    href: '/customers/quote',
    label: 'Orçamento',
    isSelected: (p) => p === '/customers/quote',
  },
  { href: '/fleet/vehicles', label: 'Frota', isSelected: (p) => p.startsWith('/fleet') },
  {
    href: '/finance/payments',
    label: 'Pagamentos',
    isSelected: (p) => p === '/finance/payments',
  },
  { href: '/finance/fines', label: 'Multas', isSelected: (p) => p === '/finance/fines' },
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
