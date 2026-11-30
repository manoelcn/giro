import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { usePowerSearchConfig } from "@astryxdesign/core/PowerSearch";
import {
  Table,
  type TableColumn,
  toSearchFilters,
  useTableFiltering,
  useTableFilterState,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import {
  blockCustomer,
  deleteCustomer,
  listCustomers,
  unblockCustomer,
  type Customer,
} from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, formatCpf } from "../format";
import { Feedback } from "../../../shared/ui/Page";

const customerSearchFields = [
  { key: "full_name", type: "string", label: "Nome" },
  { key: "national_id", type: "string", label: "CPF" },
  { key: "email", type: "string", label: "E-mail" },
  { key: "phone", type: "string", label: "Telefone" },
  {
    key: "status",
    type: "enum",
    label: "Situação",
    enumValues: [
      { value: "ACTIVE", label: "Ativo" },
      { value: "BLOCKED", label: "Bloqueado" },
    ],
  },
] as const;

export function CustomerListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [reloadCount, setReloadCount] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState((location.state as { message?: string } | null)?.message ?? "");
  const [isLoading, setIsLoading] = useState(true);

  const { config, applyFilters } = usePowerSearchConfig(customerSearchFields);
  const { filters, onFilterChange } = useTableFilterState();
  const filterPlugin = useTableFiltering<Customer>({
    filters,
    onFilterChange,
    searchConfig: config,
    variant: "inline-compact",
  });

  useEffect(() => {
    let active = true;
    listCustomers()
      .then((result) => {
        if (active) {
          setCustomers(result.results);
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Não foi possível carregar os clientes."));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [reloadCount]);

  async function runAction(action: () => Promise<unknown>, success: string) {
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      setReloadCount((count) => count + 1);
    } catch (requestError) {
      setError(errorMessage(requestError, "Não foi possível concluir a ação."));
    }
  }

  function handleDelete(customer: Customer) {
    if (window.confirm(`Excluir o cliente ${customer.full_name}?`)) {
      void runAction(() => deleteCustomer(customer.id), "Cliente excluído.");
    }
  }

  const columns: TableColumn<Customer>[] = useMemo(
    () => [
      { key: "full_name", header: "Nome", filter: "full_name" },
      {
        key: "national_id",
        header: "CPF",
        filter: "national_id",
        renderCell: (customer) => formatCpf(customer.national_id),
      },
      { key: "email", header: "E-mail", filter: "email" },
      { key: "phone", header: "Telefone", filter: "phone" },
      { key: "completed_rentals", header: "Locações concluídas" },
      {
        key: "status",
        header: "Situação",
        filter: "status",
        renderCell: (customer) => (
          <Badge
            label={customer.status === "ACTIVE" ? "Ativo" : "Bloqueado"}
            variant={customer.status === "ACTIVE" ? "success" : "warning"}
          />
        ),
      },
      {
        key: "actions",
        header: "Ações",
        renderCell: (customer) => (
          <HStack gap={3} wrap="wrap">
            <Link className="fleet-action-link" to={`/customers/${customer.id}/edit`}>
              Editar
            </Link>
            <Link className="fleet-action-link" to={`/customers/${customer.id}/history`}>
              Histórico
            </Link>
            <Button
              label={customer.status === "ACTIVE" ? "Bloquear" : "Desbloquear"}
              onClick={() =>
                void runAction(
                  () =>
                    customer.status === "ACTIVE"
                      ? blockCustomer(customer.id)
                      : unblockCustomer(customer.id),
                  customer.status === "ACTIVE"
                    ? "Cliente bloqueado."
                    : "Cliente desbloqueado.",
                )
              }
              size="sm"
            />
            <Button
              label="Excluir"
              onClick={() => handleDelete(customer)}
              size="sm"
              variant="destructive"
            />
          </HStack>
        ),
      },
    ],
    [],
  );

  const visibleCustomers = useMemo(
    () => applyFilters(toSearchFilters(filters, columns, config), customers),
    [applyFilters, columns, config, customers, filters],
  );

  return (
    <CustomersPage
      description="Cadastro de clientes, histórico de locações e bloqueios."
      title="Clientes"
    >
      <HStack>
        <Button
          label="Cadastrar novo cliente"
          onClick={() => navigate("/customers/new")}
          type="button"
          variant="secondary"
        />
      </HStack>

      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {message && (
        <Feedback role="status" tone="success">
          {message}
        </Feedback>
      )}
      {isLoading && (
        <Text as="p" role="status">
          Carregando clientes...
        </Text>
      )}
      {!isLoading && (
        <VStack gap={2}>
          <Table
            columns={columns}
            data={visibleCustomers}
            emptyState={<Text as="p">Nenhum cliente encontrado.</Text>}
            hasHover
            idKey="id"
            plugins={{ filter: filterPlugin }}
          />
        </VStack>
      )}
    </CustomersPage>
  );
}