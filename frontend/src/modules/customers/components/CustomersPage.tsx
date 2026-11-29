import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { HStack } from "@astryxdesign/core/HStack";

import { Page } from "../../../shared/ui/Page";

const links = [
  { to: "/customers", label: "Clientes", end: true },
  { to: "/customers/insurances", label: "Seguros", end: false },
  { to: "/customers/quote", label: "Orçamento", end: false },
  { to: "/customers/overdue", label: "Atrasos", end: false },
];

export function CustomersPage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Page description={description} eyebrow="Clientes" title={title}>
      <HStack
        as="nav"
        aria-label="Seções de clientes"
        className="fleet-nav"
        gap={3}
        wrap="wrap"
      >
        {links.map((item) => (
          <NavLink
            className={({ isActive }) =>
              `fleet-nav-link${isActive ? " is-active" : ""}`
            }
            end={item.end}
            key={item.to}
            to={item.to}
          >
            {item.label}
          </NavLink>
        ))}
      </HStack>
      {children}
    </Page>
  );
}
