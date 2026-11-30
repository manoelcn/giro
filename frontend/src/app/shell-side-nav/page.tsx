'use client';

import type {
  ComponentProps,
  ComponentPropsWithoutRef,
  ReactNode,
  SVGProps,
} from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';

import { useAuth } from '../../shared/auth/AuthContext';
import {
  navigationItems,
  visibleNavigation,
  type NavigationItem,
} from '../../shared/navigation';

type InternalLinkProps = ComponentPropsWithoutRef<'a'> & { href?: string };

function InternalLink({ href = '/reservations', ...props }: InternalLinkProps) {
  return <Link to={href} {...props} />;
}

const CarIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </svg>
);

const PlusIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const KeyIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <circle cx="7.5" cy="15.5" r="5.5" />
    <path d="m21 2-9.6 9.6" />
    <path d="m15.5 7.5 3 3L22 7l-3-3" />
  </svg>
);

const UsersIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const WalletIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
    <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
  </svg>
);

const ReceiptIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
    <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
    <path d="M12 17.5v-11" />
  </svg>
);

const UserCircleIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="10" r="3" />
    <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
  </svg>
);

const LogOutIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

const ShieldIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    width={20}
    height={20}
    aria-hidden="true"
    {...props}
  >
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
  </svg>
);

const iconByHref: Record<string, ComponentProps<typeof SideNavItem>['icon']> = {
  '/reservations': 'calendar',
  '/reservations/new': PlusIcon,
  '/rentals': KeyIcon,
  '/customers': UsersIcon,
  '/my/history': 'clock',
  '/customers/quote': 'search',
  '/fleet/vehicles': CarIcon,
  '/finance/payments': WalletIcon,
  '/finance/fines': 'warning',
  '/finance/billing': ReceiptIcon,
  '/accounts/employees': ShieldIcon,
};

function renderNavItems(items: NavigationItem[], pathname: string) {
  return items.map((item) => (
    <SideNavItem
      as={InternalLink}
      href={item.href}
      icon={iconByHref[item.href] ?? 'info'}
      isSelected={item.isSelected(pathname)}
      key={item.href}
      label={item.label}
    />
  ));
}

const primaryHrefs = new Set([
  '/reservations',
  '/reservations/new',
  '/rentals',
  '/customers',
  '/customers/quote',
  '/my/history',
]);

const managementHrefs = new Set([
  '/fleet/vehicles',
  '/finance/payments',
  '/finance/fines',
  '/finance/billing',
  '/accounts/employees',
]);

export function ShellSideNav({ children }: { children?: ReactNode }) {
  const { pathname } = useLocation();
  const { status, employee, hasRole, logout } = useAuth();
  const isAuthenticated = status === 'authenticated';
  const isCustomer = employee?.role === 'CUSTOMER';

  const items = isAuthenticated ? visibleNavigation(navigationItems, hasRole) : [];
  const primaryItems = items.filter((item) => primaryHrefs.has(item.href));
  const managementItems = items.filter((item) => managementHrefs.has(item.href));

  return (
    <AppShell
      contentPadding={4}
      height="fill"
      variant="surface"
      sideNav={
        isAuthenticated ? (
          <SideNav
            collapsible
            resizable={{ defaultWidth: 260, minWidth: 220, maxWidth: 360 }}
            header={
              <SideNavHeading
                heading="Giro"
                subheading="Locadora de Veículos"
                icon={<NavIcon icon={<Icon icon={CarIcon} size="sm" />} />}
                headingHref={isCustomer ? '/my/history' : '/reservations'}
              />
            }
            footer={
              employee ? (
                <SideNavSection title="Conta" isHeaderHidden>
                  <SideNavItem
                    href={isCustomer ? '/my/history' : '/reservations'}
                    icon={UserCircleIcon}
                    label={employee.full_name}
                  />
                  <SideNavItem
                    icon={LogOutIcon}
                    label="Sair"
                    onClick={logout}
                    size="sm"
                  />
                </SideNavSection>
              ) : undefined
            }
          >
            {primaryItems.length > 0 && (
              <SideNavSection title="Atendimento" isHeaderHidden>
                {renderNavItems(primaryItems, pathname)}
              </SideNavSection>
            )}
            {primaryItems.length > 0 && managementItems.length > 0 && <Divider />}
            {managementItems.length > 0 && (
              <SideNavSection title="Gestão">
                {renderNavItems(managementItems, pathname)}
              </SideNavSection>
            )}
          </SideNav>
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}

export default ShellSideNav;
